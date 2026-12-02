/**
 * Clinic scene (storyboard page1): the patient on the left, the working panel
 * on the right, tabs along the bottom.
 *
 * Tabs: TALK, EXAMINE, EVIDENCE · n, TOWN MAP. TALK and EXAMINE are views in this
 * scene; EVIDENCE and TOWN MAP open their own full-screen scenes.
 * Game rules live in core/ (runtime, CaseSession, StoryManager); this scene
 * only renders and forwards input.
 */
import Phaser from 'phaser';
import { runtime, placeLabel } from '../core/runtime';
import { audioManager } from '../audio/AudioManager';
import { CursorManager } from '../ui/CursorManager';
import { BASE_SIZE, useBaseCamera } from '../ui/renderScale';
import { CLINIC, CSS, TOP_BAR } from '../ui/layout';
import { FONT_BODY, FONT_TITLE, addNine, addText } from '../ui/widgets';
import { TabBar } from '../ui/TabBar';
import { reduceMotion } from '../ui/motion';
import { ExamineView } from '../views/ExamineView';
import { TalkView } from '../views/TalkView';

type TabId = 'talk' | 'examine' | 'evidence' | 'town';

/** Id of the patient whose arrival bell already rang. */
let announcedCase: string | null = null;

export class Clinic extends Phaser.Scene {
  private clockText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private hearts: Phaser.GameObjects.Image[] = [];
  private tabs!: TabBar;
  private talk!: TalkView;
  private examine!: ExamineView;

  constructor() {
    super({ key: 'Clinic' });
  }

  create(): void {
    // Scene instances are reused on restart, so drop references to destroyed objects.
    this.hearts = [];
    useBaseCamera(this);
    CursorManager.set('default');
    const rt = runtime();
    rt.ensureRun();
    const c = rt.currentCase();

    audioManager.music('music-night-shift');
    // The door bell rings once per patient, not each time the player returns from the board or map.
    if (announcedCase !== c.id) {
      announcedCase = c.id;
      audioManager.play('sfx-arrive', { delayMs: 200 });
    }

    this.add.image(BASE_SIZE.width / 2, BASE_SIZE.height / 2, 'bg-clinic');
    this.buildPatient(c.patient.sprite, c.patient.name, `Patient ${String(rt.patientNumber())} · ${placeLabel(c.patient.place)}`);

    // Right-hand panel frame shared by every tab.
    const p = CLINIC.panel;
    addNine(this, 'ui-panel', p.x, p.y, p.w, p.h, 6);

    this.talk = new TalkView(this, rt, {
      onAsked: () => {
        this.refreshHud();
        this.tabs.setBadge('evidence', rt.session().getClues().length, true);
      },
      onRestart: () => {
        announcedCase = null;
        rt.retryNight();
        this.scene.restart();
      },
    });
    this.examine = new ExamineView(this, rt, {
      onUsed: () => {
        this.refreshHud();
        this.tabs.setBadge('evidence', rt.session().getClues().length, true);
      },
    });
    this.examine.hide();

    this.buildHud();
    this.tabs = new TabBar(
      this,
      20,
      CLINIC.tabs.y,
      [
        { id: 'talk', label: 'TALK' },
        { id: 'examine', label: 'EXAMINE' },
        { id: 'evidence', label: 'EVIDENCE', badge: rt.session().getClues().length },
        { id: 'town', label: 'TOWN MAP' },
      ],
      rt.uiTab,
      (id) => {
        this.showTab(id as TabId);
      },
    );
    // Left/Right switch tabs, unless a tool (the X-ray lens) is using the arrows.
    this.input.keyboard?.on('keydown-LEFT', () => {
      if (!this.examine.capturesArrows()) this.tabs.cycle(-1);
    });
    this.input.keyboard?.on('keydown-RIGHT', () => {
      if (!this.examine.capturesArrows()) this.tabs.cycle(1);
    });
    this.refreshHud();
    this.showTab(rt.uiTab);
  }

  // ── Patient and nameplate ──────────────────────────────────────────────────

  private buildPatient(sprite: string, name: string, subtitle: string): void {
    const { x, y } = CLINIC.patient;
    const key = `patient-${sprite}`;
    const patient = this.add.sprite(x, y, key);
    if (reduceMotion()) {
      patient.setFrame(0);
    } else {
      patient.play(`${key}-idle`);
      // Stepped fade-in (no smooth tween).
      patient.setAlpha(0);
      [0.25, 0.5, 0.75, 1].forEach((a, i) => {
        this.time.delayedCall(80 * (i + 1), () => {
          patient.setAlpha(a);
        });
      });
    }

    const n = CLINIC.nameplate;
    addNine(this, 'ui-panel-dark', n.x, n.y, n.w, n.h, 4);
    addText(this, n.x + n.w / 2, n.y + 8, name.toUpperCase(), {
      fontFamily: FONT_TITLE,
      fontSize: '8px',
      color: CSS.yellow,
    })
      .setLetterSpacing(1)
      .setOrigin(0.5, 0.5);
    addText(this, n.x + n.w / 2, n.y + 19, subtitle, {
      fontFamily: FONT_BODY,
      fontSize: '10px',
      color: CSS.cream,
    }).setOrigin(0.5, 0.5);
  }

  // ── Top bar ────────────────────────────────────────────────────────────────

  private buildHud(): void {
    const rt = runtime();
    const y = TOP_BAR.centreY;
    const caps = (x: number, text: string, color: string, originX = 0): Phaser.GameObjects.Text =>
      addText(this, x, y, text, { fontFamily: FONT_TITLE, fontSize: '8px', color })
        .setLetterSpacing(1)
        .setOrigin(originX, 0.5);

    const night = caps(12, `NIGHT ${String(rt.nightNumber())}/3`, CSS.yellow);
    this.clockText = caps(night.x + night.width + 12, rt.clock.text(), CSS.cream);
    caps(BASE_SIZE.width / 2, 'HOLLOWMERE CLINIC', CSS.cream, 0.5);
    caps(BASE_SIZE.width - 12, `FOG · NIGHT ${String(rt.fogNight())}`, CSS.mist, 1);

    // Reputation hearts and score sit between the title and the fog counter.
    for (let i = 0; i < 3; i++) {
      this.hearts.push(this.add.image(410 + i * 18, y, 'ui-heart-full').setOrigin(0, 0.5));
    }
    this.scoreText = caps(474, 'SCORE 0', CSS.mist);
  }

  private refreshHud(): void {
    const rt = runtime();
    const s = rt.story.snapshot();
    this.clockText.setText(rt.clock.text());
    this.scoreText.setText(`SCORE ${String(s.score)}`);
    this.hearts.forEach((h, i) => {
      h.setTexture(i < s.reputation ? 'ui-heart-full' : 'ui-heart-empty');
    });
  }

  // ── Tabs ───────────────────────────────────────────────────────────────────

  /**
   * TALK and EXAMINE live in this scene. EVIDENCE and TOWN MAP are full-screen
   * scenes; the last of TALK / EXAMINE is remembered so BACK returns to it.
   */
  private showTab(id: TabId): void {
    if (id === 'evidence') {
      this.scene.start('EvidenceBoard');
      return;
    }
    if (id === 'town') {
      this.scene.start('TownMap', { mode: 'browse' });
      return;
    }
    runtime().uiTab = id;
    if (id === 'talk') {
      this.examine.hide();
      this.talk.show();
    } else {
      this.talk.hide();
      this.examine.show();
    }
  }
  override update(_time: number, delta: number): void {
    this.examine.update(delta);
  }
}
