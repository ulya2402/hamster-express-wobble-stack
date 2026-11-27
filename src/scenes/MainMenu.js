import { Scene } from 'phaser';
import { YouTubePlayables } from '../YouTubePlayables';
import { SKINS } from '../data/GameData';
import { RoadRenderer } from '../gameobjects/RoadRenderer';
import { SoundFX } from '../audio/SoundFX';

export class MainMenu extends Scene
{
    constructor ()
    {
        super('MainMenu');
    }

    create ()
    {
        this._starting = false;
        this.registry.set('gameActive', false);
        this.demoDist = 0;
        this.animClock = 0;

        this.road = new RoadRenderer(this);
        this.demoScooter = this.add.image(0, 0, 'hamster_mochi_happy_0')
            .setOrigin(0.5, 1)
            .setDepth(25);
        this.demoBoxes = [
            this.add.image(0, 0, 'pkg_parcel_0').setOrigin(0.5, 1).setDepth(26),
            this.add.image(0, 0, 'pkg_cake_0').setOrigin(0.5, 1).setDepth(27),
            this.add.image(0, 0, 'pkg_kitty_0').setOrigin(0.5, 1).setDepth(28)
        ];

        this._createMenuUI();
        this._relayout();

        // Notify YouTube Playables SDK that the game is fully ready for user input
        YouTubePlayables.gameReady();
        YouTubePlayables.loadLanguage().catch(() => {});

        this.scene.bringToTop('UI');

        this.scale.on('resize', this._relayout, this);
        this._keyPlayHandler = (e) => {
            if (e.code === 'Space' || e.code === 'Enter')
            {
                this._startGame();
            }
        };
        this.input.keyboard?.on('keydown', this._keyPlayHandler);

        this.events.once('shutdown', () => {
            this.scale.off('resize', this._relayout, this);
            this.input.keyboard?.off('keydown', this._keyPlayHandler);
            this.road?.destroy();
        });
    }

    _createMenuUI ()
    {
        // Title Banner Container
        this.titleGroup = this.add.container(0, 0).setDepth(40);
        const bannerBg = this.add.graphics();
        bannerBg.fillStyle(0x2a1e2e, 1);
        bannerBg.fillRoundedRect(-234, -64, 468, 128, 16);
        bannerBg.fillStyle(0xff6f61, 1);
        bannerBg.fillRoundedRect(-228, -58, 456, 116, 12);
        bannerBg.fillStyle(0xffd166, 1);
        bannerBg.fillRoundedRect(-216, -48, 432, 46, 8);

        const titleTop = this.add.text(0, -25, 'HAMSTER EXPRESS', {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '32px',
            color: '#2A1E2E'
        }).setOrigin(0.5);

        const titleBot = this.add.text(0, 26, 'WOBBLE STACK!', {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '30px',
            color: '#FFF8EB',
            stroke: '#2A1E2E',
            strokeThickness: 7
        }).setOrigin(0.5);

        this.titleGroup.add([bannerBg, titleTop, titleBot]);

        // Best & Coins Pill
        this.statsGroup = this.add.container(0, 0).setDepth(40);
        const statsBg = this.add.graphics();
        statsBg.fillStyle(0x2a1e2e, 0.92);
        statsBg.fillRoundedRect(-170, -24, 340, 48, 12);
        statsBg.fillStyle(0xfff8eb, 1);
        statsBg.fillRoundedRect(-166, -20, 332, 40, 9);

        const crown = this.add.image(-132, 0, 'icon_crown').setScale(0.85);
        this.bestText = this.add.text(-110, 0, 'BEST 0', {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '18px',
            color: '#2A1E2E'
        }).setOrigin(0, 0.5);

        const coinIcon = this.add.image(44, 0, 'icon_coin').setScale(0.85);
        this.coinsText = this.add.text(64, 0, '0', {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '18px',
            color: '#C77700'
        }).setOrigin(0, 0.5);

        this.statsGroup.add([statsBg, crown, this.bestText, coinIcon, this.coinsText]);

        // Play Button
        this.playBtnGroup = this.add.container(0, 0).setDepth(45);
        const playGfx = this.add.graphics();
        playGfx.fillStyle(0x2a1e2e, 1);
        playGfx.fillRoundedRect(-134, -40, 268, 84, 16);
        playGfx.fillStyle(0x3a9d32, 1);
        playGfx.fillRoundedRect(-128, -28, 256, 66, 12);
        playGfx.fillStyle(0x6ecb63, 1);
        playGfx.fillRoundedRect(-128, -36, 256, 64, 12);
        playGfx.fillStyle(0x9ae66e, 1);
        playGfx.fillRect(-118, -31, 236, 10);

        const playLabel = this.add.text(0, -4, 'PLAY!', {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '36px',
            color: '#FFF8EB',
            stroke: '#2A1E2E',
            strokeThickness: 7
        }).setOrigin(0.5);

        const playHit = this.add.rectangle(0, 0, 268, 84, 0xffffff, 0)
            .setInteractive({ useHandCursor: true });

        playHit.on('pointerdown', () => {
            this.playBtnGroup.setScale(0.95);
        });
        playHit.on('pointerup', () => {
            this.playBtnGroup.setScale(1);
            this._startGame();
        });
        playHit.on('pointerout', () => {
            this.playBtnGroup.setScale(1);
        });

        this.playBtnGroup.add([playGfx, playLabel, playHit]);

        // 4-Card Skin Selector Bar
        this.skinGroup = this.add.container(0, 0).setDepth(42);
        this.skinCards = [];

        SKINS.forEach((skin, idx) => {
            const card = this.add.container((idx - 1.5) * 116, 0);
            const cardBg = this.add.graphics();
            const preview = this.add.image(0, -12, `hamster_${skin.id}_happy_0`).setScale(0.56);
            const nameTxt = this.add.text(0, 27, skin.name.toUpperCase(), {
                fontFamily: 'Arial Black, sans-serif',
                fontSize: '12px',
                color: '#2A1E2E'
            }).setOrigin(0.5);
            const statusTxt = this.add.text(0, 42, '', {
                fontFamily: 'Arial Black, sans-serif',
                fontSize: '11px',
                color: '#2A1E2E'
            }).setOrigin(0.5);
            const lockIcon = this.add.image(28, -26, 'icon_lock').setScale(0.75);
            const hit = this.add.rectangle(0, 6, 104, 96, 0xffffff, 0)
                .setInteractive({ useHandCursor: true });

            hit.on('pointerup', () => this._onSkinCardClick(skin));

            card.add([cardBg, preview, nameTxt, statusTxt, lockIcon, hit]);
            this.skinGroup.add(card);
            this.skinCards.push({ skin, card, cardBg, preview, statusTxt, lockIcon });
        });

        this._refreshSaveUI();
    }

    _onSkinCardClick (skin)
    {
        SoundFX.unlock();
        const unlocked = this.registry.get('unlockedSkins') || ['mochi'];
        let coins = this.registry.get('coins') || 0;

        if (unlocked.includes(skin.id))
        {
            SoundFX.playClick();
            this.registry.set('activeSkin', skin.id);
            this._persistSave();
            this._refreshSaveUI();
            return;
        }

        if (coins >= skin.cost)
        {
            coins -= skin.cost;
            const nextUnlocked = [ ...unlocked, skin.id ];
            this.registry.set('coins', coins);
            this.registry.set('hudCoins', coins);
            this.registry.set('unlockedSkins', nextUnlocked);
            this.registry.set('activeSkin', skin.id);
            SoundFX.playUnlock();
            this._persistSave();
            this._refreshSaveUI();
        }
        else
        {
            SoundFX.playTumble();
        }
    }

    _persistSave ()
    {
        const payload = {
            highScore: this.registry.get('highScore') || 0,
            bestStack: this.registry.get('bestStack') || 3,
            coins: this.registry.get('coins') || 0,
            unlockedSkins: this.registry.get('unlockedSkins') || ['mochi'],
            activeSkin: this.registry.get('activeSkin') || 'mochi'
        };
        this.registry.set('saveData', payload);
        YouTubePlayables.saveData(payload).catch(() => {});
    }

    _refreshSaveUI ()
    {
        const best = this.registry.get('highScore') || 0;
        const coins = this.registry.get('coins') || 0;
        const unlocked = this.registry.get('unlockedSkins') || ['mochi'];
        const active = this.registry.get('activeSkin') || 'mochi';

        this.bestText.setText(`BEST ${best}`);
        this.coinsText.setText(`${coins}`);

        for (const item of this.skinCards)
        {
            const isUnlocked = unlocked.includes(item.skin.id);
            const isActive = active === item.skin.id;
            const canBuy = !isUnlocked && coins >= item.skin.cost;

            item.cardBg.clear();
            item.cardBg.fillStyle(0x2a1e2e, 1);
            item.cardBg.fillRoundedRect(-52, -42, 104, 98, 12);
            item.cardBg.fillStyle(isActive ? 0xffd166 : (isUnlocked ? 0xfff8eb : 0xd8e2ec), 1);
            item.cardBg.fillRoundedRect(-48, -38, 96, 90, 9);

            item.lockIcon.setVisible(!isUnlocked);
            item.preview.setAlpha(isUnlocked ? 1 : 0.72);

            if (isActive)
            {
                item.statusTxt.setText('RIDING').setColor('#2D7D32');
            }
            else if (isUnlocked)
            {
                item.statusTxt.setText('READY').setColor('#3A86FF');
            }
            else
            {
                item.statusTxt.setText(`${item.skin.cost} C`).setColor(canBuy ? '#2D7D32' : '#6E5A7D');
            }
        }
    }

    _relayout ()
    {
        if (!this.sys || !this.cameras || !this.cameras.main) return;
        const layout = this.road.getLayout();
        const { view, centerX } = layout;

        const scaleUI = Math.min(1, view.width / 540);
        this.titleGroup.setPosition(centerX, view.y + Math.max(94, view.height * 0.13)).setScale(scaleUI);
        this.statsGroup.setPosition(centerX, this.titleGroup.y + 92 * scaleUI).setScale(scaleUI);

        const bottomMargin = view.bottom - Math.max(82, view.height * 0.1);
        this.skinGroup.setPosition(centerX, bottomMargin).setScale(Math.min(1, view.width / 500));
        this.playBtnGroup.setPosition(centerX, bottomMargin - 116 * Math.min(1, view.width / 500)).setScale(scaleUI);

        this.road.resize();
    }

    _startGame ()
    {
        if (this._starting) return;
        this._starting = true;
        SoundFX.unlock();
        SoundFX.playClick();
        this.scene.start('Game');
    }

    update (time, delta)
    {
        const dt = Math.min(delta / 1000, 0.05);
        this.animClock += dt;
        this.demoDist += dt * 14;

        this.road.update(dt, 14, this.demoDist);

        // Animated preview hamster cruising gently down the 2.5D road
        const activeSkin = this.registry.get('activeSkin') || 'mochi';
        const wf = Math.floor(this.animClock * 10) % 2;
        const pf = Math.floor(this.animClock * 3.5) % 2;
        const swayX = Math.sin(this.animClock * 1.5) * 44;
        const tilt = Math.cos(this.animClock * 1.5) * 0.24;

        const base = this.road.project(swayX, 7, 0);
        const texKey = `hamster_${activeSkin}_happy_${wf}`;
        if (this.demoScooter.texture.key !== texKey) this.demoScooter.setTexture(texKey);
        this.demoScooter.setPosition(base.x, base.y + 4).setScale(base.scale * 1.25).setAngle(tilt * 8);

        const ids = ['parcel', 'cake', 'kitty'];
        let z = 72;
        for (let i = 0; i < this.demoBoxes.length; i++)
        {
            const box = this.demoBoxes[i];
            const bTex = `pkg_${ids[i]}_${pf}`;
            if (box.texture.key !== bTex) box.setTexture(bTex);
            const ox = swayX + Math.sin(tilt) * (14 + i * 16);
            const p = this.road.project(ox, 7, z);
            box.setPosition(p.x, p.y).setScale(base.scale * 1.22).setAngle(tilt * (6 + i * 3));
            z += 30;
        }

        window.__HAMSTER_STATE__ = {
            scene: 'MainMenu',
            activeSkin,
            highScore: this.registry.get('highScore') || 0,
            coins: this.registry.get('coins') || 0
        };
    }
}
