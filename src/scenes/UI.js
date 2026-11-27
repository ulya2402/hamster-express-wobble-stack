import Phaser from 'phaser';
import { GridSnap } from '../GridSnap';
import { YouTubePlayables } from '../YouTubePlayables';
import { SoundFX } from '../audio/SoundFX';

export class UI extends Phaser.Scene
{
    constructor ()
    {
        super('UI');
    }

    init ()
    {
        this.gridSnap = new GridSnap(this);
        this.gridSnap.setPadding(14, 14);
        this.scene.bringToTop();
    }

    create ()
    {
        // Top-right persistent YouTube-synced Audio + Pause controls
        this.audioBtn = this.add.image(0, 0, 'icon_audio_on')
            .setInteractive({ useHandCursor: true })
            .setDepth(100);

        this.pauseBtn = this.add.image(0, 0, 'icon_pause')
            .setInteractive({ useHandCursor: true })
            .setDepth(100)
            .setVisible(false);

        // Top-left live gameplay HUD badge container
        this.hudContainer = this.add.container(0, 0).setDepth(100).setVisible(false);
        this._buildHudPanel();

        this.gridSnap.addSprite(this.audioBtn, GridSnap.TOP_RIGHT, 0, 0);
        this.gridSnap.addSprite(this.pauseBtn, GridSnap.TOP_RIGHT, -54, 0);
        this.gridSnap.addSprite(this.hudContainer, GridSnap.TOP_LEFT, 0, 0);
        this.gridSnap.resize();

        // Sync initial YouTube audio policy
        const ytEnabled = YouTubePlayables.isAudioEnabled();
        SoundFX.setYouTubeAudioEnabled(ytEnabled);
        this._refreshAudioIcon();

        YouTubePlayables.setAudioChangeCallback((enabled) => {
            SoundFX.setYouTubeAudioEnabled(enabled);
            this._refreshAudioIcon();
        });

        this.audioBtn.on('pointerdown', (pointer, lx, ly, event) => {
            event?.stopPropagation?.();
            SoundFX.unlock();
            SoundFX.setUserMuted(!SoundFX.userMuted);
            SoundFX.playClick();
            this._refreshAudioIcon();
        });

        this.pauseBtn.on('pointerdown', (pointer, lx, ly, event) => {
            event?.stopPropagation?.();
            SoundFX.unlock();
            SoundFX.playClick();
            this.game.events.emit('toggle-pause');
        });

        // Listen to registry updates
        this.registry.events.on('changedata-gameActive', this._onGameActiveChanged, this);
        this.registry.events.on('changedata-hudScore', this._onScoreChanged, this);
        this.registry.events.on('changedata-hudStack', this._onStackChanged, this);
        this.registry.events.on('changedata-hudCoins', this._onCoinsChanged, this);

        this.events.once('shutdown', this._cleanup, this);
    }

    _buildHudPanel ()
    {
        const bg = this.add.graphics();
        bg.fillStyle(0x2a1e2e, 0.9);
        bg.fillRoundedRect(0, 0, 232, 66, 10);
        bg.fillStyle(0xfff8eb, 1);
        bg.fillRoundedRect(3, 3, 226, 60, 8);
        bg.fillStyle(0xffe9c9, 1);
        bg.fillRect(6, 36, 220, 24);

        this.scoreLabel = this.add.text(12, 8, 'SCORE 0', {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '20px',
            color: '#2A1E2E'
        }).setOrigin(0, 0);

        this.stackLabel = this.add.text(12, 39, 'STACK x3', {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '15px',
            color: '#D9534F'
        }).setOrigin(0, 0);

        const coinIcon = this.add.image(146, 48, 'icon_coin').setScale(0.7);
        this.coinLabel = this.add.text(162, 39, '0', {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '16px',
            color: '#C77700'
        }).setOrigin(0, 0);

        this.hudContainer.add([bg, this.scoreLabel, this.stackLabel, coinIcon, this.coinLabel]);
    }

    _onGameActiveChanged (parent, active)
    {
        this.hudContainer.setVisible(Boolean(active));
        this.pauseBtn.setVisible(Boolean(active));
        this.scene.bringToTop();
    }

    _onScoreChanged (parent, val)
    {
        this.scoreLabel?.setText(`SCORE ${Math.floor(val || 0)}`);
    }

    _onStackChanged (parent, val)
    {
        this.stackLabel?.setText(`STACK x${val || 0}`);
    }

    _onCoinsChanged (parent, val)
    {
        this.coinLabel?.setText(`${Math.floor(val || 0)}`);
    }

    _refreshAudioIcon ()
    {
        const audible = SoundFX.ytAudioAllowed && !SoundFX.userMuted;
        this.audioBtn?.setTexture(audible ? 'icon_audio_on' : 'icon_audio_off');
    }

    _cleanup ()
    {
        YouTubePlayables.unsetAudioChangeCallback();
        this.registry.events.off('changedata-gameActive', this._onGameActiveChanged, this);
        this.registry.events.off('changedata-hudScore', this._onScoreChanged, this);
        this.registry.events.off('changedata-hudStack', this._onStackChanged, this);
        this.registry.events.off('changedata-hudCoins', this._onCoinsChanged, this);
    }
}
