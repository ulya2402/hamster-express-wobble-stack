import { Scene } from 'phaser';
import { RoadRenderer } from '../gameobjects/RoadRenderer';
import { WobbleStack } from '../gameobjects/WobbleStack';
import { ObstacleManager } from '../gameobjects/ObstacleManager';
import { SoundFX } from '../audio/SoundFX';

export class Game extends Scene
{
    constructor ()
    {
        super('Game');
    }

    create ()
    {
        this.isPaused = false;
        this.gameEnded = false;
        this.distanceMeters = 0;
        this.score = 0;
        this.runCoins = 0;
        this.bonusScore = 0;
        this.comboMultiplier = 1;
        this.speed = 21;
        this.hasMoved = false;

        const savedCoins = this.registry.get('coins') || 0;
        this.registry.set('gameActive', true);
        this.registry.set('hudScore', 0);
        this.registry.set('hudStack', 3);
        this.registry.set('hudCoins', savedCoins);

        this.road = new RoadRenderer(this);
        window.__HAMSTER_SET_DAY_PHASE__ = (p) => this.road?.setDayPhase(p);
        const activeSkin = this.registry.get('activeSkin') || 'mochi';
        this.wobble = new WobbleStack(this, this.road, activeSkin);
        this.obstacles = new ObstacleManager(this, this.road);

        this._setupParticles();
        this._createBottomControls();
        this._createHintOverlay();
        this._createPauseOverlay();
        this._bindEvents();
        this._relayout();

        this.scene.bringToTop('UI');

        SoundFX.unlock();
        SoundFX.startBgm();
    }

    _setupParticles ()
    {
        this.activeBursts = new Set();
    }

    _emitBurst (x, y, tints, count = 12)
    {
        const palette = Array.isArray(tints) && tints.length ? tints : [0xffd166, 0x72efdd, 0xff5e6c];
        for (let i = 0; i < count; i++)
        {
            const color = palette[i % palette.length];
            const rect = this.add.rectangle(x, y, 6, 6, color).setDepth(50);
            this.activeBursts?.add(rect);

            const angle = Math.random() * Math.PI * 2;
            const speed = 42 + Math.random() * 88;
            const dx = Math.cos(angle) * speed;
            const dy = Math.sin(angle) * speed - 35;

            this.tweens.add({
                targets: rect,
                x: x + dx,
                y: y + dy + 42,
                scaleX: 0.2,
                scaleY: 0.2,
                alpha: 0,
                duration: 380 + Math.random() * 140,
                ease: 'Quad.easeOut',
                onComplete: () => {
                    this.activeBursts?.delete(rect);
                    if (rect.scene) rect.destroy();
                }
            });
        }
    }

    _createBottomControls ()
    {
        // Bottom-center visual Wobble Balance Gauge + Rescue Direction Pill
        this.gaugeGroup = this.add.container(0, 0).setDepth(60);
        this.gaugeGfx = this.add.graphics();
        this.gaugeNeedle = this.add.graphics();
        this.gaugePillGfx = this.add.graphics();
        this.gaugeLabel = this.add.text(0, -30, 'BALANCE', {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '14px',
            color: '#FFF8EB',
            stroke: '#2A1E2E',
            strokeThickness: 4
        }).setOrigin(0.5);
        this.gaugeGroup.add([this.gaugeGfx, this.gaugeNeedle, this.gaugePillGfx, this.gaugeLabel]);
        this._drawStaticGauge();

        // Bottom-right thumb-friendly TRICK FLIP! button
        this.flipGroup = this.add.container(0, 0).setDepth(62);
        this.flipRingGfx = this.add.graphics();
        this.flipIcon = this.add.image(0, -6, 'icon_flip').setScale(0.95);
        this.flipText = this.add.text(0, 22, 'FLIP', {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '14px',
            color: '#FFF8EB',
            stroke: '#2A1E2E',
            strokeThickness: 4
        }).setOrigin(0.5);
        this.flipHit = this.add.circle(0, 0, 48, 0xffffff, 0)
            .setInteractive({ useHandCursor: true });

        this.flipHit.on('pointerdown', (pointer, lx, ly, event) => {
            event?.stopPropagation?.();
            SoundFX.unlock();
            this.flipGroup.setScale(0.92);
            this.wobble.triggerTrickFlip();
        });
        this.flipHit.on('pointerup', () => this.flipGroup.setScale(1));
        this.flipHit.on('pointerout', () => this.flipGroup.setScale(1));

        this.flipGroup.add([this.flipRingGfx, this.flipIcon, this.flipText, this.flipHit]);
    }

    _drawStaticGauge ()
    {
        const g = this.gaugeGfx;
        g.clear();
        g.fillStyle(0x2a1e2e, 0.92);
        g.fillRoundedRect(-104, -14, 208, 28, 12);
        // Safe green middle + yellow caution + red danger ends
        g.fillStyle(0xff4d6d, 1);
        g.fillRoundedRect(-98, -9, 196, 18, 8);
        g.fillStyle(0xffd166, 1);
        g.fillRect(-70, -9, 140, 18);
        g.fillStyle(0x6ecb63, 1);
        g.fillRect(-38, -9, 76, 18);
        g.fillStyle(0xffffff, 0.65);
        g.fillRect(-2, -10, 4, 20);
    }

    _createHintOverlay ()
    {
        this.hintGroup = this.add.container(0, 0).setDepth(55);
        const pill = this.add.graphics();
        pill.fillStyle(0x2a1e2e, 0.85);
        pill.fillRoundedRect(-165, -24, 330, 48, 12);
        const hand = this.add.image(-124, 0, 'hand_swipe').setScale(0.8);
        const txt = this.add.text(14, 0, 'DRAG OR  ← →  TO BALANCE!', {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '16px',
            color: '#FFD166'
        }).setOrigin(0.5);

        this.hintGroup.add([pill, hand, txt]);
        this.tweens.add({
            targets: hand,
            x: -96,
            duration: 550,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });
    }

    _createPauseOverlay ()
    {
        this.pauseGroup = this.add.container(0, 0).setDepth(120).setVisible(false);

        const dim = this.add.rectangle(0, 0, 2400, 2400, 0x1a1220, 0.65)
            .setInteractive();
        const box = this.add.graphics();
        box.fillStyle(0x2a1e2e, 1);
        box.fillRoundedRect(-170, -145, 340, 290, 18);
        box.fillStyle(0xfff8eb, 1);
        box.fillRoundedRect(-164, -139, 328, 278, 14);

        const heading = this.add.text(0, -96, 'PAUSED', {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '34px',
            color: '#2A1E2E'
        }).setOrigin(0.5);

        const makeBtn = (y, label, fillColor, onClick) => {
            const btn = this.add.container(0, y);
            const g = this.add.graphics();
            g.fillStyle(0x2a1e2e, 1);
            g.fillRoundedRect(-118, -26, 236, 52, 12);
            g.fillStyle(fillColor, 1);
            g.fillRoundedRect(-114, -22, 228, 44, 10);
            const t = this.add.text(0, 0, label, {
                fontFamily: 'Arial Black, sans-serif',
                fontSize: '21px',
                color: '#FFF8EB',
                stroke: '#2A1E2E',
                strokeThickness: 5
            }).setOrigin(0.5);
            const hit = this.add.rectangle(0, 0, 236, 52, 0xffffff, 0)
                .setInteractive({ useHandCursor: true });
            hit.on('pointerup', (p, lx, ly, ev) => {
                ev?.stopPropagation?.();
                SoundFX.playClick();
                onClick();
            });
            btn.add([g, t, hit]);
            return btn;
        };

        const resumeBtn = makeBtn(-22, 'RESUME', 0x6ecb63, () => this._togglePause(false));
        const restartBtn = makeBtn(44, 'RESTART', 0x3a86ff, () => {
            this._togglePause(false);
            this.scene.restart();
        });
        const menuBtn = makeBtn(110, 'MAIN MENU', 0xff6f61, () => {
            this._togglePause(false);
            this.scene.start('MainMenu');
        });

        this.pauseGroup.add([dim, box, heading, resumeBtn, restartBtn, menuBtn]);
    }

    _bindEvents ()
    {
        this.cursors = this.input.keyboard?.createCursorKeys();
        this.keyA = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.A);
        this.keyD = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.D);
        this.keyW = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.W);

        this._onKeyDown = (e) => {
            if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW')
            {
                if (!this.isPaused && !this.gameEnded)
                {
                    SoundFX.unlock();
                    this.wobble.triggerTrickFlip();
                }
            }
            else if (e.code === 'KeyP' || e.code === 'Escape')
            {
                if (!this.gameEnded)
                {
                    this._togglePause();
                }
            }
        };
        this.input.keyboard?.on('keydown', this._onKeyDown);

        // Touch & mouse steering mapped cleanly to road-relative coordinates
        this._steerFromPointer = (pointer) => {
            if (this.isPaused || this.gameEnded) return;
            const layout = this.road.getLayout();
            const relX = (pointer.x - layout.centerX) * (208 / layout.roadHalfWidth);
            this.wobble.setTargetOffsetX(relX);
            this._markMoved();
        };

        this.input.on('pointerdown', (pointer) => {
            SoundFX.unlock();
            this._steerFromPointer(pointer);
        });
        this.input.on('pointermove', (pointer) => {
            if (pointer.isDown)
            {
                this._steerFromPointer(pointer);
            }
        });
        this.input.on('pointerup', () => {
            this.wobble.clearTargetOffset();
        });

        // Stack events -> celebratory popups, camera punch & particles
        this.wobble.on('stack-changed', (count) => {
            this.registry.set('hudStack', count);
        });

        this.wobble.on('flip-catch', ({ combo, x, y }) => {
            this.comboMultiplier = Math.min(5, this.comboMultiplier + 1);
            const pts = 100 * combo * this.comboMultiplier;
            this.bonusScore += pts;
            this.cameras.main.shake(90, 0.004);
            this._emitBurst(x, y - 20, [0xffd166, 0x72efdd, 0xff5e6c], 18);
            this._spawnPopup(x, y - 48, combo > 1 ? `TRICK FLIP x${combo}! +${pts}` : `FLIP CATCH! +${pts}`, '#FFD166');
        });

        this.wobble.on('flip-miss', ({ x, y }) => {
            this.comboMultiplier = 1;
            this._spawnPopup(x, y - 40, 'OOPS!', '#FF6F61');
        });

        this.wobble.on('mimic-attached', () => {
            this.cameras.main.shake(120, 0.007);
            const pos = this.wobble.getScooterScreenPos();
            this._emitBurst(pos.x, pos.y - 75, [0x9d4edd, 0xffd166, 0xff4d6d], 18);
            this._spawnPopup(pos.x, pos.y - 125, 'CHOMPY MIMIC! TAP FLIP TO YEET!', '#FF4D6D');
        });

        this.wobble.on('mimic-chomp', ({ eatenName, x, y }) => {
            this.comboMultiplier = 1;
            this.cameras.main.shake(160, 0.009);
            this._emitBurst(x, y, [0x9d4edd, 0xff4d6d, 0xffffff], 18);
            this._spawnPopup(x, y - 24, `CHOMP! ATE ${eatenName.toUpperCase()}!`, '#FF4D6D');
        });

        this.wobble.on('mimic-yeeted', ({ x, y, combo }) => {
            this.comboMultiplier = Math.min(5, this.comboMultiplier + 1);
            const pts = 150 * this.comboMultiplier;
            this.bonusScore += pts;
            this.cameras.main.shake(90, 0.005);
            this._emitBurst(x, y - 20, [0x6ecb63, 0xffd166, 0x9d4edd], 22);
            this._spawnPopup(x, y - 50, `MIMIC YEETED! +${pts}`, '#6ECB63');
        });

        this.wobble.on('mimic-recaught', ({ x, y }) => {
            this._emitBurst(x, y - 20, [0x9d4edd, 0xff4d6d], 14);
            this._spawnPopup(x, y - 48, 'DODGE THE RED RING!', '#FF4D6D');
        });

        this.wobble.on('close-save', () => {
            this.comboMultiplier = Math.min(5, this.comboMultiplier + 1);
            const pts = 50 * this.comboMultiplier;
            this.bonusScore += pts;
            const pos = this.wobble.getScooterScreenPos();
            this._emitBurst(pos.x, pos.y - 45, [0x6ecb63, 0xffd166], 12);
            this._spawnPopup(pos.x, pos.y - 90, `CLOSE SAVE! +${pts}`, '#6ECB63');
        });

        this.wobble.on('stack-spilled', ({ lost }) => {
            this.comboMultiplier = 1;
            this.cameras.main.shake(150, 0.008);
            const pos = this.wobble.getScooterScreenPos();
            this._emitBurst(pos.x, pos.y - 40, [0xff5e6c, 0xf6ca94], 14);
            this._spawnPopup(pos.x, pos.y - 80, lost > 1 ? 'WOBBLE SPILL!' : '-1 BOX!', '#FF5E6C');
        });

        this.wobble.on('shield-absorbed', () => {
            const pos = this.wobble.getScooterScreenPos();
            this._emitBurst(pos.x, pos.y - 35, [0xffd166, 0xfff3b0], 16);
            this._spawnPopup(pos.x, pos.y - 85, 'HONEY SAVED YOU!', '#FFD166');
        });

        this.wobble.on('all-spilled', () => {
            this._handleGameOver();
        });

        this._onTogglePauseEvent = () => {
            if (!this.gameEnded) this._togglePause();
        };
        this.game.events.on('toggle-pause', this._onTogglePauseEvent);
        this.scale.on('resize', this._relayout, this);

        this.events.once('shutdown', () => {
            SoundFX.stopBgm();
            this.registry.set('gameActive', false);
            this.scale.off('resize', this._relayout, this);
            this.game.events.off('toggle-pause', this._onTogglePauseEvent);
            this.input.keyboard?.off('keydown', this._onKeyDown);
            this.road?.destroy();
            this.wobble?.destroy();
            this.obstacles?.destroy();
        });
    }

    _markMoved ()
    {
        if (this.hasMoved) return;
        this.hasMoved = true;
        this.tweens.add({
            targets: this.hintGroup,
            alpha: 0,
            duration: 350,
            onComplete: () => this.hintGroup?.setVisible(false)
        });
    }

    _togglePause (forceState)
    {
        const next = typeof forceState === 'boolean' ? forceState : !this.isPaused;
        this.isPaused = next;
        this.pauseGroup.setVisible(next);
        SoundFX.setPaused(next);
        this._syncDebugState();
    }

    _syncDebugState ()
    {
        window.__HAMSTER_STATE__ = {
            scene: 'Game',
            score: Math.floor(this.score),
            distance: Math.floor(this.distanceMeters),
            stackCount: this.wobble.getRegularStackCount(),
            hasMimic: this.wobble.hasMimicOnTop(),
            slipping: this.wobble.slipTimer > 0,
            combo: this.comboMultiplier,
            dayPhase: Number(this.road.getDayPhase().toFixed(2)),
            nightFactor: Number(this.road.getNightFactor().toFixed(2)),
            scooterX: Math.round(this.wobble.scooterOffsetX),
            runCoins: this.runCoins,
            flipCharge: Math.floor(this.wobble.flipCharge),
            tilt: Number(this.wobble.tilt.toFixed(2)),
            paused: this.isPaused,
            gameEnded: this.gameEnded
        };
    }

    _spawnPopup (x, y, text, color = '#FFD166')
    {
        const lbl = this.add.text(x, y, text, {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '20px',
            color,
            stroke: '#2A1E2E',
            strokeThickness: 6
        }).setOrigin(0.5).setDepth(75);

        this.tweens.add({
            targets: lbl,
            y: y - 56,
            alpha: 0,
            duration: 850,
            ease: 'Quad.easeOut',
            onComplete: () => lbl.destroy()
        });
    }

    _relayout ()
    {
        if (!this.sys || !this.cameras || !this.cameras.main) return;
        const layout = this.road.getLayout();
        const { view, centerX } = layout;

        this.road.resize();
        this.wobble.syncVisuals(0);

        this.gaugeGroup.setPosition(centerX, view.bottom - 38);

        const flipX = Math.min(view.right - 64, centerX + Math.min(view.width * 0.4, 240));
        this.flipGroup.setPosition(flipX, view.bottom - 68);

        this.hintGroup.setPosition(centerX, view.y + 118);
        this.pauseGroup.setPosition(centerX, view.centerY);
    }

    _updateFlipButtonUI ()
    {
        const hasMimic = this.wobble.hasMimicOnTop();
        const ready = this.wobble.canTriggerFlip();
        const g = this.flipRingGfx;
        g.clear();

        const bgCol = hasMimic
            ? (Math.floor(this.time.now / 140) % 2 === 0 ? 0xff4d6d : 0xffb703)
            : (ready ? 0xffb703 : 0x4ea8de);

        g.fillStyle(0x2a1e2e, 1);
        g.fillCircle(0, 0, 44);
        g.fillStyle(bgCol, 1);
        g.fillCircle(0, 0, 39);

        if (!ready)
        {
            const pct = Phaser.Math.Clamp(this.wobble.flipCharge / 100, 0, 1);
            g.lineStyle(6, 0xffd166, 1);
            g.beginPath();
            g.arc(0, 0, 35, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2, false);
            g.strokePath();
        }
        else
        {
            const pulse = 1 + Math.sin(this.time.now * (hasMimic ? 0.02 : 0.01)) * 0.07;
            this.flipIcon.setScale(0.95 * pulse);
        }

        this.flipText.setText(hasMimic ? 'YEET!' : (ready ? 'FLIP!' : `${Math.floor(this.wobble.flipCharge)}%`));
        this.flipText.setColor(hasMimic ? '#FFF8EB' : (ready ? '#2A1E2E' : '#FFF8EB'));
        this.flipText.setStroke('#2A1E2E', (ready && !hasMimic) ? 0 : 4);
    }

    _updateGaugeNeedle ()
    {
        const n = this.gaugeNeedle;
        n.clear();
        const normTilt = Phaser.Math.Clamp(this.wobble.tilt, -1, 1);
        const nx = normTilt * 90;

        n.fillStyle(0x2a1e2e, 1);
        n.fillRoundedRect(nx - 7, -15, 14, 30, 5);
        n.fillStyle(0xffffff, 1);
        n.fillRoundedRect(nx - 4, -12, 8, 24, 3);

        const hintDir = this.wobble.getRescueHintDir();
        const pill = this.gaugePillGfx;
        pill.clear();

        if (this.wobble.honeyTimer > 0)
        {
            pill.fillStyle(0x2a1e2e, 0.9);
            pill.fillRoundedRect(-76, -42, 152, 24, 8);
            pill.fillStyle(0xffd166, 1);
            pill.fillRoundedRect(-73, -40, 146, 20, 6);
            this.gaugeLabel.setText('HONEY SHIELD!').setColor('#2A1E2E').setStroke('#2A1E2E', 0);
        }
        else if (hintDir !== 0)
        {
            const blink = Math.floor(this.time.now / 150) % 2 === 0;
            pill.fillStyle(0x2a1e2e, 0.92);
            pill.fillRoundedRect(-84, -42, 168, 24, 8);
            pill.fillStyle(blink ? 0x6ecb63 : 0xffd166, 1);
            pill.fillRoundedRect(-81, -40, 162, 20, 6);
            this.gaugeLabel
                .setText(hintDir > 0 ? 'STEER RIGHT →' : '← STEER LEFT')
                .setColor('#2A1E2E')
                .setStroke('#2A1E2E', 0);
        }
        else if (this.wobble.slipTimer > 0)
        {
            pill.fillStyle(0x2a1e2e, 0.9);
            pill.fillRoundedRect(-68, -42, 136, 24, 8);
            pill.fillStyle(0xffe066, 1);
            pill.fillRoundedRect(-65, -40, 130, 20, 6);
            this.gaugeLabel.setText('SLIPPERY!').setColor('#2A1E2E').setStroke('#2A1E2E', 0);
        }
        else
        {
            this.gaugeLabel
                .setText('BALANCE')
                .setColor('#FFF8EB')
                .setStroke('#2A1E2E', 4);
        }
    }

    _handleGameOver ()
    {
        if (this.gameEnded) return;
        this.gameEnded = true;
        SoundFX.stopBgm();
        SoundFX.playGameOver();

        this._spawnPopup(this.road.getLayout().centerX, this.road.getLayout().playerY - 120, 'DELIVERY OVER!', '#FF5E6C');

        const summary = {
            score: Math.floor(this.score),
            coinsEarned: this.runCoins,
            maxStack: this.wobble.maxStackSeen,
            bestCombo: this.wobble.bestCombo,
            distance: Math.floor(this.distanceMeters)
        };

        this.time.delayedCall(850, () => {
            if (this.scene.isActive('Game'))
            {
                this.scene.start('GameOver', summary);
            }
        });
    }

    update (time, delta)
    {
        if (this.isPaused)
        {
            this._syncDebugState();
            return;
        }

        const dt = Math.min(delta / 1000, 0.05);

        // Smooth, comfortable cruising speed ramp (20m/s up to 31m/s)
        const targetSpeed = Math.min(31, 20 + this.distanceMeters * 0.013);
        this.speed = this.gameEnded ? Math.max(0, this.speed - dt * 24) : targetSpeed;
        this.distanceMeters += this.speed * dt;

        // Keyboard input
        let kbDir = 0;
        if (!this.gameEnded)
        {
            if (this.cursors?.left?.isDown || this.keyA?.isDown) kbDir -= 1;
            if (this.cursors?.right?.isDown || this.keyD?.isDown) kbDir += 1;
            if (kbDir !== 0) this._markMoved();
        }

        this.road.update(dt, this.speed, this.distanceMeters);
        this.wobble.update(dt, kbDir);

        if (!this.gameEnded)
        {
            this.obstacles.update(dt, this.distanceMeters, this.wobble, {
                onCoin: (x, y) => {
                    this.runCoins += 1;
                    this.bonusScore += 15 * this.comboMultiplier;
                    this.wobble.addFlipCharge(8);
                    SoundFX.playCoin();
                    this._emitBurst(x, y - 16, [0xffd166, 0xfff3b0], 7);
                    const totalCoins = (this.registry.get('coins') || 0) + this.runCoins;
                    this.registry.set('hudCoins', totalCoins);
                },
                onBump: (x, y) => {
                    this._emitBurst(x, y - 10, [0xffd166, 0xff9f1c], 10);
                    this._spawnPopup(x, y - 55, 'BUMP! FLIP READY!', '#FFD166');
                },
                onPuddle: (x, y) => {
                    this._emitBurst(x, y - 8, [0x5ce1e6, 0xffffff], 11);
                    this._spawnPopup(x, y - 48, 'SPLASH!', '#72EFDD');
                },
                onBanana: (x, y, res) => {
                    if (res === 'slipped')
                    {
                        this.cameras.main.shake(120, 0.006);
                        this._emitBurst(x, y - 14, [0xffe066, 0xffffff], 14);
                        this._spawnPopup(x, y - 58, 'WHOA! BANANA SLIP!', '#FFE066');
                    }
                },
                onHazard: (x, y, kind, res) => {
                    if (res === 'lost')
                    {
                        this.cameras.main.shake(150, 0.009);
                        this._emitBurst(x, y - 18, [0xff6b35, 0xffffff], 14);
                    }
                },
                onDuck: (x, y) => {
                    this._emitBurst(x, y - 14, [0xffd166, 0xffffff], 12);
                    this._spawnPopup(x, y - 52, 'QUACK!', '#FFD166');
                },
                onWind: (x, y) => {
                    SoundFX.playWind();
                    this._spawnPopup(x, y - 48, 'WHOOSH!', '#E0F7FA');
                },
                onHoney: (x, y) => {
                    this.bonusScore += 40;
                    SoundFX.playPickup();
                    this._emitBurst(x, y - 18, [0xffb703, 0xfff3b0], 16);
                    this._spawnPopup(x, y - 56, 'HONEY SHIELD!', '#FFB703');
                },
                onParcel: (x, y) => {
                    const added = this.wobble.addRandomPackage();
                    SoundFX.playPickup();
                    this._emitBurst(x, y - 18, [0x72efdd, 0xffd166], 15);
                    if (added)
                    {
                        this.bonusScore += 60 * this.comboMultiplier;
                        this._spawnPopup(x, y - 58, '+1 PARCEL!', '#72EFDD');
                    }
                    else
                    {
                        this.bonusScore += 150;
                        this._spawnPopup(x, y - 58, 'MAX STACK +150!', '#FFD166');
                    }
                }
            });

            // Live score ticks cleanly with regular stack height multiplier
            const stackMult = 1 + this.wobble.getRegularStackCount() * 0.25;
            this.score = this.distanceMeters * stackMult * 2.2 + this.bonusScore;
            this.registry.set('hudScore', Math.floor(this.score));
        }

        this._updateGaugeNeedle();
        this._updateFlipButtonUI();
        this._syncDebugState();
    }
}
