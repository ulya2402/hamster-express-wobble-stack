import { Scene } from 'phaser';
import { YouTubePlayables } from '../YouTubePlayables';
import { RoadRenderer } from '../gameobjects/RoadRenderer';
import { SoundFX } from '../audio/SoundFX';

export class GameOver extends Scene
{
    constructor ()
    {
        super('GameOver');
    }

    init (data)
    {
        this.runSummary = {
            score: Math.floor(Math.max(0, data?.score || 0)),
            coinsEarned: Math.floor(Math.max(0, data?.coinsEarned || 0)),
            maxStack: Math.max(1, data?.maxStack || 3),
            bestCombo: Math.max(0, data?.bestCombo || 0),
            distance: Math.max(0, data?.distance || 0)
        };
    }

    create ()
    {
        this._restarting = false;
        this.registry.set('gameActive', false);

        const prevBest = this.registry.get('highScore') || 0;
        const prevCoins = this.registry.get('coins') || 0;
        const prevBestStack = this.registry.get('bestStack') || 3;

        const isNewBest = this.runSummary.score > prevBest;
        const nextBest = Math.max(prevBest, this.runSummary.score);
        const nextCoins = prevCoins + this.runSummary.coinsEarned;
        const nextBestStack = Math.max(prevBestStack, this.runSummary.maxStack);

        this.registry.set('highScore', nextBest);
        this.registry.set('coins', nextCoins);
        this.registry.set('hudCoins', nextCoins);
        this.registry.set('bestStack', nextBestStack);

        const savePayload = {
            highScore: nextBest,
            bestStack: nextBestStack,
            coins: nextCoins,
            unlockedSkins: this.registry.get('unlockedSkins') || ['mochi'],
            activeSkin: this.registry.get('activeSkin') || 'mochi'
        };
        this.registry.set('saveData', savePayload);

        // Official YouTube Playables SDK engagement score + cloud save
        YouTubePlayables.sendScore(this.runSummary.score);
        YouTubePlayables.saveData(savePayload).catch(() => {});

        this.road = new RoadRenderer(this);
        this._buildCard(isNewBest, nextBest, nextCoins);
        this._relayout();
        this.scene.bringToTop('UI');

        this.scale.on('resize', this._relayout, this);
        this._onKeyDown = (e) => {
            if (e.code === 'Space' || e.code === 'Enter')
            {
                this._playAgain();
            }
        };
        this.input.keyboard?.on('keydown', this._onKeyDown);

        this.events.once('shutdown', () => {
            this.scale.off('resize', this._relayout, this);
            this.input.keyboard?.off('keydown', this._onKeyDown);
            this.road?.destroy();
        });
    }

    _buildCard (isNewBest, nextBest, nextCoins)
    {
        this.cardGroup = this.add.container(0, 0).setDepth(50);

        const bg = this.add.graphics();
        bg.fillStyle(0x2a1e2e, 1);
        bg.fillRoundedRect(-216, -210, 432, 420, 18);
        bg.fillStyle(0xfff8eb, 1);
        bg.fillRoundedRect(-210, -204, 420, 408, 14);
        bg.fillStyle(0xff6f61, 1);
        bg.fillRoundedRect(-198, -192, 396, 62, 10);

        const heading = this.add.text(0, -161, 'DELIVERY COMPLETE!', {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '26px',
            color: '#FFF8EB',
            stroke: '#2A1E2E',
            strokeThickness: 6
        }).setOrigin(0.5);

        const scoreLbl = this.add.text(0, -90, `${this.runSummary.score}`, {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '52px',
            color: '#2A1E2E'
        }).setOrigin(0.5);

        const badge = this.add.text(0, -42, isNewBest ? '★ NEW HIGH SCORE! ★' : `BEST: ${nextBest}`, {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '18px',
            color: isNewBest ? '#D9534F' : '#6E5A7D'
        }).setOrigin(0.5);

        // Stats box
        bg.fillStyle(0xffe9c9, 1);
        bg.fillRoundedRect(-182, -16, 364, 118, 10);

        const rows = [
            `DISTANCE: ${this.runSummary.distance}m`,
            `MAX STACK: ${this.runSummary.maxStack} BOXES`,
            `BEST FLIP COMBO: x${this.runSummary.bestCombo}`,
            `COINS: +${this.runSummary.coinsEarned} (TOTAL ${nextCoins})`
        ];
        const statsTxt = this.add.text(0, 43, rows.join('\n'), {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '16px',
            color: '#2A1E2E',
            align: 'center',
            lineSpacing: 6
        }).setOrigin(0.5);

        const makeBtn = (x, y, w, label, color, cb) => {
            const c = this.add.container(x, y);
            const g = this.add.graphics();
            g.fillStyle(0x2a1e2e, 1);
            g.fillRoundedRect(-w / 2, -30, w, 60, 12);
            g.fillStyle(color, 1);
            g.fillRoundedRect(-w / 2 + 4, -26, w - 8, 52, 9);
            const t = this.add.text(0, 0, label, {
                fontFamily: 'Arial Black, sans-serif',
                fontSize: '21px',
                color: '#FFF8EB',
                stroke: '#2A1E2E',
                strokeThickness: 5
            }).setOrigin(0.5);
            const hit = this.add.rectangle(0, 0, w, 60, 0xffffff, 0)
                .setInteractive({ useHandCursor: true });
            hit.on('pointerup', () => cb());
            c.add([g, t, hit]);
            return c;
        };

        const againBtn = makeBtn(-66, 152, 224, 'PLAY AGAIN', 0x6ecb63, () => this._playAgain());
        const menuBtn = makeBtn(122, 152, 124, 'MENU', 0x3a86ff, () => {
            SoundFX.playClick();
            this.scene.start('MainMenu');
        });

        this.cardGroup.add([bg, heading, scoreLbl, badge, statsTxt, againBtn, menuBtn]);
    }

    _playAgain ()
    {
        if (this._restarting) return;
        this._restarting = true;
        SoundFX.unlock();
        SoundFX.playClick();
        this.scene.start('Game');
    }

    _relayout ()
    {
        if (!this.sys || !this.cameras || !this.cameras.main) return;
        const view = this.scale.getViewPort(this.cameras.main);
        const s = Math.min(1, view.width / 470, view.height / 540);
        this.cardGroup.setPosition(view.centerX, view.centerY).setScale(s);
        this.road.resize();
    }

    update (time, delta)
    {
        const dt = Math.min(delta / 1000, 0.05);
        this.road.update(dt, 8, time * 0.008);

        window.__HAMSTER_STATE__ = {
            scene: 'GameOver',
            score: this.runSummary.score,
            highScore: this.registry.get('highScore') || 0,
            coins: this.registry.get('coins') || 0
        };
    }
}
