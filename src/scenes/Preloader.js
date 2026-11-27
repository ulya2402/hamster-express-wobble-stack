import { Scene } from 'phaser';
import { YouTubePlayables } from '../YouTubePlayables';
import { PixelArtForge } from '../art/PixelArtForge';

export class Preloader extends Scene
{
    constructor ()
    {
        super('Preloader');
    }

    init ()
    {
        this.createLoadingBar();

        // Notify YouTube Playables that the initial loader frame is displayed
        YouTubePlayables.firstFrameReady();
    }

    create ()
    {
        // Generate all crisp 2.5D pixel-art textures deterministically with smooth bar progress
        PixelArtForge.generateAll(this, (progress) => {
            this.updateProgress(progress);
        });

        // Launch persistent UI overlay scene
        this.scene.launch('UI');

        // Enter MainMenu after short frame yield so progress bar 100% is rendered cleanly
        this.time.delayedCall(60, () => {
            this.scene.start('MainMenu');
        });
    }

    createLoadingBar ()
    {
        const view = this.scale.getViewPort(this.cameras.main);
        const cx = view.centerX;
        const cy = view.centerY;

        this.bgRect = this.add.rectangle(cx, cy, view.width, view.height, 0x56b4e9);

        this.titleText = this.add.text(cx, cy - 80, 'HAMSTER EXPRESS', {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '36px',
            color: '#FFF8EB',
            stroke: '#2A1E2E',
            strokeThickness: 8
        }).setOrigin(0.5);

        this.subText = this.add.text(cx, cy - 38, 'LOADING PIXEL PARCELS...', {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '18px',
            color: '#FFD166',
            stroke: '#2A1E2E',
            strokeThickness: 5
        }).setOrigin(0.5);

        const barW = Math.min(340, view.width * 0.72);
        this.barMaxWidth = barW - 8;

        this.barFrame = this.add.rectangle(cx, cy + 12, barW, 30, 0x2a1e2e)
            .setStrokeStyle(4, 0xfff8eb);
        this.barFill = this.add.rectangle(cx - this.barMaxWidth / 2, cy + 12, 8, 18, 0xffd166)
            .setOrigin(0, 0.5);

        this.scale.on('resize', this._onResize, this);
        this.events.once('shutdown', () => {
            this.scale.off('resize', this._onResize, this);
        });
    }

    _onResize ()
    {
        if (!this.sys || !this.cameras || !this.cameras.main) return;
        const view = this.scale.getViewPort(this.cameras.main);
        const cx = view.centerX;
        const cy = view.centerY;
        const barW = Math.min(340, view.width * 0.72);
        this.barMaxWidth = barW - 8;

        this.bgRect?.setPosition(cx, cy).setSize(view.width, view.height);
        this.titleText?.setPosition(cx, cy - 80);
        this.subText?.setPosition(cx, cy - 38);
        this.barFrame?.setPosition(cx, cy + 12).setSize(barW, 30);
        this.barFill?.setPosition(cx - this.barMaxWidth / 2, cy + 12);
    }

    updateProgress (progress)
    {
        if (this.barFill)
        {
            this.barFill.width = Math.max(8, this.barMaxWidth * Phaser.Math.Clamp(progress, 0, 1));
        }
    }
}
