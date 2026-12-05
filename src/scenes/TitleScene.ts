import Phaser from 'phaser';
import { BPM, COLORS, FACING, PLAYER_ANGLE, RENDER_SCALE, SPRITES, TEXT, WIDTH } from '../config';
import { Controls } from '../controls';
import { label } from '../text';
import { fitCamera } from '../view';

/** The band, in the order the title lines them up. */
const LINEUP = ['chirp', 'ticker', 'thumper', 'clapper', 'sweeper', 'stepper', 'carrier', 'core'] as const;

export class TitleScene extends Phaser.Scene {
  private craft!: Phaser.GameObjects.Image;
  private band: Phaser.GameObjects.Image[] = [];
  private time0 = 0;
  private controls!: Controls;
  private prompt!: Phaser.GameObjects.Text;

  constructor() {
    super('title');
  }

  preload() {
    for (const key of SPRITES) this.load.image(key, `sprites/${key}.png`);
  }

  create() {
    fitCamera(this, RENDER_SCALE);
    this.time0 = this.time.now;
    this.cameras.main.fadeIn(250);
    const cx = WIDTH / 2;

    // The name, with the 2 in the signal colour, centred as one line.
    const name = label(this, 0, 30, 'OVERTONE', 30, TEXT.ink, { title: true });
    const two = label(this, 0, 30, '2', 30, TEXT.signal, { title: true });
    const gap = 10, left = cx - (name.width + gap + two.width) / 2;
    name.setX(left);
    two.setX(left + name.width + gap);
    label(this, cx, 76, 'FLY THE SIGNAL THROUGH A GIANT SYNTHESIZER', 7, TEXT.dim, { align: 'center' });

    // The craft turns a quarter to fly right, at a whole-pixel 2x.
    this.craft = this.add.image(cx, 116, 'player').setAngle(PLAYER_ANGLE).setScale(2);

    this.add.graphics().lineStyle(0.5, COLORS.dim, 0.5).lineBetween(cx - 150, 150, cx + 150, 150);
    this.band = LINEUP.map((key, i) =>
      this.add.image(cx + (i - (LINEUP.length - 1) / 2) * 34, 176, key).setAngle(FACING[key]?.angle ?? 0).setFlipY(!!FACING[key]?.flipY),
    );
    this.prompt = label(this, cx, 204, '', 8, TEXT.ink, { align: 'center' });
    this.controls = new Controls(this);
    this.input.once('pointerdown', (p: Phaser.Input.Pointer) => p.wasTouch && this.scene.start('stage'));
  }

  update(time: number) {
    const inp = this.controls.read();
    const verb = inp.device === 'touch' ? 'TAP' : inp.device === 'pad' ? 'PRESS A' : 'PRESS ENTER';
    this.prompt.setText(`${verb} TO START`);
    if (inp.confirm || inp.fire) {
      this.scene.start('stage');
      return;
    }
    // Everything bobs on Stage I's beat: the craft weaves, the band hops on alternate beats.
    const beats = ((time - this.time0) / 1000) * (BPM / 60);
    this.craft.setY(116 + 3 * Math.sin((beats * Math.PI) / 2));
    this.band.forEach((img, i) => img.setY(176 - 2 * Math.max(0, Math.sin((beats + (i % 2)) * Math.PI))));
  }
}
