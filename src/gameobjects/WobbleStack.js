import Phaser from 'phaser';
import { getPackageById, PACKAGES } from '../data/GameData';
import { SoundFX } from '../audio/SoundFX';

const MAX_STACK_HEIGHT = 10;
const CATCH_RADIUS_PX = 68;
const MAX_OFFSET_X = 180;

/**
 * Manages the hamster scooter, 2.5D stacked packages with kid-friendly Catch Rescue
 * balance physics, Chompy Mimic monster traps, Banana Slips, Turbo Boosts,
 * Trick Flips, and night headlights.
 */
export class WobbleStack extends Phaser.Events.EventEmitter
{
    constructor (scene, road, skinId = 'mochi')
    {
        super();

        this.scene = scene;
        this.road = road;
        this.skinId = skinId;

        this.scooterOffsetX = 0;
        this.targetOffsetX = null;
        this.scooterVx = 0;
        this.prevScooterVx = 0;

        this.hopZ = 0;
        this.hopVz = 0;

        this.tilt = 0;
        this.tiltVel = 0;
        this.spillGraceTimer = 0;
        this.maxAbsTiltReached = 0;
        this.invulnTimer = 0;

        // Powerups, traps & combos
        this.honeyTimer = 0;
        this.slipTimer = 0;
        this.bumpFlipTimer = 0;
        this.flipCharge = 45;
        this.flipCombo = 0;
        this.bestCombo = 0;
        this.maxStackSeen = 3;

        this.starMoodTimer = 0;
        this.animClock = 0;
        this.wobbleWave = 0;
        this.dead = false;

        // Visual container layers
        this.headlightGfx = scene.add.graphics().setDepth(14);
        this.shadowSprite = scene.add.image(0, 0, 'shadow_oval').setDepth(20);
        this.targetGfx = scene.add.graphics().setDepth(21);
        this.auraGfx = scene.add.graphics().setDepth(24);
        this.scooterSprite = scene.add.image(0, 0, `hamster_${this.skinId}_happy_0`)
            .setOrigin(0.5, 1)
            .setDepth(25);
        this.dizzyGfx = scene.add.graphics().setDepth(44);
        this.panicLabel = scene.add.text(0, 0, '!', {
            fontFamily: 'Arial Black, sans-serif',
            fontSize: '26px',
            color: '#FF3B5C',
            stroke: '#2A1E2E',
            strokeThickness: 6
        }).setOrigin(0.5).setDepth(45).setVisible(false);

        this.stack = [];
        this.airborneFlips = [];
        this.fallingItems = [];

        this._initStartingStack();
        this.syncVisuals(0);
    }

    _initStartingStack ()
    {
        const starters = ['parcel', 'cake', 'kitty'];
        starters.forEach((id) => this.addPackage(id, true));
    }

    setSkin (skinId)
    {
        this.skinId = skinId;
    }

    setTargetOffsetX (offsetX)
    {
        this.targetOffsetX = Phaser.Math.Clamp(offsetX, -MAX_OFFSET_X, MAX_OFFSET_X);
    }

    clearTargetOffset ()
    {
        this.targetOffsetX = null;
    }

    hasMimicOnTop ()
    {
        if (this.stack.length === 0) return false;
        return Boolean(this.stack[this.stack.length - 1].isMimic);
    }

    addPackage (pkgId, silent = false)
    {
        if (this.stack.length >= MAX_STACK_HEIGHT)
        {
            return false;
        }

        const def = getPackageById(pkgId);
        const sprite = this.scene.add.image(0, 0, `pkg_${def.id}_0`)
            .setOrigin(0.5, 1)
            .setDepth(26 + this.stack.length);

        const entry = {
            def,
            sprite,
            squash: silent ? 0 : 0.35,
            localOffsetX: 0,
            isMimic: false,
            chompTimer: 0
        };

        // Always keep any active Mimic sitting on the very top of the stack
        if (this.hasMimicOnTop())
        {
            const mimic = this.stack.pop();
            this.stack.push(entry);
            this.stack.push(mimic);
        }
        else
        {
            this.stack.push(entry);
        }

        this.maxStackSeen = Math.max(this.maxStackSeen, this.getRegularStackCount());

        if (!silent)
        {
            this.starMoodTimer = 0.75;
            this.emit('stack-changed', this.getRegularStackCount());
        }

        return true;
    }

    getRegularStackCount ()
    {
        return this.stack.filter((s) => !s.isMimic).length;
    }

    addRandomPackage ()
    {
        const pick = PACKAGES[Math.floor(Math.random() * PACKAGES.length)];
        return this.addPackage(pick.id, false);
    }

    attachMimic ()
    {
        if (this.dead) return false;

        if (this.honeyTimer > 0)
        {
            this.honeyTimer = 0;
            this.invulnTimer = 1.0;
            this.emit('shield-absorbed');
            return 'shielded';
        }

        if (this.hasMimicOnTop())
        {
            const top = this.stack[this.stack.length - 1];
            top.chompTimer = Math.max(1.0, top.chompTimer);
            this.tiltVel += (Math.random() < 0.5 ? -1 : 1) * 0.45;
            SoundFX.playMimicReveal();
            return 'refreshed';
        }

        const def = getPackageById('mimic');
        const sprite = this.scene.add.image(0, 0, 'pkg_mimic_0')
            .setOrigin(0.5, 1)
            .setDepth(26 + this.stack.length);

        this.stack.push({
            def,
            sprite,
            squash: 0.4,
            localOffsetX: 0,
            isMimic: true,
            chompTimer: 2.6
        });

        this.hopVz = Math.max(this.hopVz, 140);
        this.tiltVel += (Math.random() < 0.5 ? -1 : 1) * 0.45;
        SoundFX.playMimicReveal();
        this.emit('mimic-attached');
        return 'attached';
    }

    canTriggerFlip ()
    {
        if (this.dead) return false;
        if (this.stack.length < 1) return false;
        if (this.hasMimicOnTop()) return true;
        if (this.airborneFlips.length >= 2) return false;
        return this.flipCharge >= 100 || this.bumpFlipTimer > 0;
    }

    triggerTrickFlip ()
    {
        if (!this.canTriggerFlip())
        {
            return false;
        }

        const isMimic = this.hasMimicOnTop();

        if (!isMimic)
        {
            if (this.bumpFlipTimer > 0)
            {
                this.bumpFlipTimer = 0;
            }
            else
            {
                this.flipCharge = Math.max(0, this.flipCharge - 100);
            }
        }

        const item = this.stack.pop();
        item.sprite.setDepth(42);

        // If yeeting a Mimic, target right near player so dodging out of the RED ring yeets it!
        const nudge = isMimic
            ? (Math.random() < 0.5 ? -1 : 1) * Phaser.Math.Between(14, 38)
            : (Math.random() < 0.5 ? -1 : 1) * Phaser.Math.Between(35, 80);

        const targetOffsetX = Phaser.Math.Clamp(this.scooterOffsetX + nudge, -162, 162);
        const startHeight = this.hopZ + 74 + this.stack.length * 24;

        this.airborneFlips.push({
            def: item.def,
            sprite: item.sprite,
            isMimic,
            elapsed: 0,
            duration: isMimic ? 0.95 : 1.18,
            startOffsetX: this.scooterOffsetX + (item.localOffsetX || 0),
            targetOffsetX,
            startZ: startHeight,
            peakZ: startHeight + 175,
            spinDir: targetOffsetX >= this.scooterOffsetX ? 1 : -1
        });

        this.hopVz = Math.max(this.hopVz, 130);
        SoundFX.playFlipLaunch();
        this.emit('stack-changed', this.getRegularStackCount());
        this.emit('flip-launched');
        return true;
    }

    addFlipCharge (amount)
    {
        this.flipCharge = Phaser.Math.Clamp(this.flipCharge + amount, 0, 100);
    }

    applyBump ()
    {
        if (this.dead) return;
        this.hopVz = 225;
        this.bumpFlipTimer = 1.8;
        this.addFlipCharge(24);

        const dir = this.tilt !== 0 ? Math.sign(this.tilt) : (Math.random() < 0.5 ? -1 : 1);
        const mult = this.honeyTimer > 0 ? 0.15 : 1;
        this.tiltVel += dir * 0.34 * mult;
        SoundFX.playBump();
    }

    applySplash ()
    {
        if (this.dead) return;
        const dir = Math.random() < 0.5 ? -1 : 1;
        const mult = this.honeyTimer > 0 ? 0.15 : 1;
        this.tiltVel += dir * 0.55 * mult;
        this.scooterVx += dir * 70 * mult;
        SoundFX.playSplash();
    }

    applyWind (dir, dt)
    {
        if (this.dead) return;
        const mult = this.honeyTimer > 0 ? 0.15 : 1;
        this.tiltVel += dir * 1.25 * mult * dt;
        this.scooterOffsetX = Phaser.Math.Clamp(
            this.scooterOffsetX + dir * 60 * mult * dt,
            -MAX_OFFSET_X,
            MAX_OFFSET_X
        );
    }

    applyBananaSlip (seconds = 2.0)
    {
        if (this.dead) return 'dead';
        if (this.honeyTimer > 0)
        {
            this.honeyTimer = 0;
            this.invulnTimer = 0.9;
            this.emit('shield-absorbed');
            return 'shielded';
        }

        this.slipTimer = Math.max(this.slipTimer, seconds);
        const dir = Math.random() < 0.5 ? -1 : 1;
        this.tiltVel += dir * 0.65;
        this.scooterVx += dir * 165;
        this.hopVz = Math.max(this.hopVz, 120);
        SoundFX.playBananaSlip();
        return 'slipped';
    }

    /**
     * Unified hazard collision (cones, road barriers, rubber ducks).
     * Loses 1 carried package unless protected by Honey Shield.
     */
    applyHazardHit ()
    {
        if (this.dead) return 'dead';

        if (this.honeyTimer > 0)
        {
            this.honeyTimer = 0;
            this.invulnTimer = 1.0;
            this.hopVz = 150;
            this.emit('shield-absorbed');
            return 'shielded';
        }

        if (this.invulnTimer > 0) return 'invuln';

        this.invulnTimer = 1.1;
        this.hopVz = 185;
        this._spillPackages(1);
        return 'lost';
    }

    activateHoneyShield (seconds = 5.5)
    {
        this.honeyTimer = Math.max(this.honeyTimer, seconds);
        this.slipTimer = 0;
        this.tiltVel *= 0.25;
        this.starMoodTimer = 1.0;
    }

    update (dt, keyboardDir)
    {
        if (this.dead)
        {
            this._updateFallingItems(dt);
            return;
        }

        this.animClock += dt;
        this.wobbleWave += dt * 4.5;

        if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
        if (this.honeyTimer > 0) this.honeyTimer = Math.max(0, this.honeyTimer - dt);
        if (this.slipTimer > 0) this.slipTimer = Math.max(0, this.slipTimer - dt);
        if (this.bumpFlipTimer > 0) this.bumpFlipTimer = Math.max(0, this.bumpFlipTimer - dt);
        if (this.starMoodTimer > 0) this.starMoodTimer = Math.max(0, this.starMoodTimer - dt);

        this.addFlipCharge(dt * 9.0);

        // Update Chompy Mimic countdown if sitting on top of the stack!
        if (this.hasMimicOnTop())
        {
            const top = this.stack[this.stack.length - 1];
            top.chompTimer -= dt;
            if (top.chompTimer <= 0)
            {
                this._triggerMimicChomp();
                if (this.dead)
                {
                    this._updateFallingItems(dt);
                    return;
                }
            }
        }

        // 1. Scooter horizontal movement (slippery icy feel if Banana Slip active!)
        this.prevScooterVx = this.scooterVx;
        const gripRate = this.slipTimer > 0 ? 5.2 : 14.5;
        const maxSpeed = 380;

        if (keyboardDir !== 0)
        {
            this.targetOffsetX = null;
            const targetVx = keyboardDir * maxSpeed;
            this.scooterVx = Phaser.Math.Linear(this.scooterVx, targetVx, 1 - Math.exp(-gripRate * dt));
        }
        else if (this.targetOffsetX !== null)
        {
            const diff = this.targetOffsetX - this.scooterOffsetX;
            const desiredVx = Phaser.Math.Clamp(diff * 11.5, -470, 470);
            this.scooterVx = Phaser.Math.Linear(this.scooterVx, desiredVx, 1 - Math.exp(-gripRate * dt));
        }
        else
        {
            const coastDecay = this.slipTimer > 0 ? 2.8 : 6.5;
            this.scooterVx *= Math.exp(-coastDecay * dt);
            if (Math.abs(this.scooterVx) < 3) this.scooterVx = 0;
        }

        // Funny banana slip lateral wobble drift
        if (this.slipTimer > 0)
        {
            this.scooterOffsetX += Math.sin(this.animClock * 10) * 115 * dt;
            this.tiltVel += Math.cos(this.animClock * 8) * 0.75 * dt;
        }

        this.scooterOffsetX += this.scooterVx * dt;
        if (this.scooterOffsetX < -MAX_OFFSET_X)
        {
            this.scooterOffsetX = -MAX_OFFSET_X;
            this.scooterVx = Math.max(0, -this.scooterVx * 0.15);
            this.targetOffsetX = Math.max(this.targetOffsetX ?? -MAX_OFFSET_X, -MAX_OFFSET_X);
        }
        else if (this.scooterOffsetX > MAX_OFFSET_X)
        {
            this.scooterOffsetX = MAX_OFFSET_X;
            this.scooterVx = Math.min(0, -this.scooterVx * 0.15);
            this.targetOffsetX = Math.min(this.targetOffsetX ?? MAX_OFFSET_X, MAX_OFFSET_X);
        }

        // 2. Vertical scooter hop spring
        if (this.hopZ > 0 || this.hopVz !== 0)
        {
            this.hopZ += this.hopVz * dt;
            this.hopVz -= 980 * dt;
            if (this.hopZ <= 0)
            {
                this.hopZ = 0;
                this.hopVz = 0;
            }
        }

        // 3. Responsive Catch-Rescue balance physics
        let steerIntent = 0;
        if (keyboardDir !== 0)
        {
            steerIntent = keyboardDir;
        }
        else if (this.targetOffsetX !== null)
        {
            const diff = this.targetOffsetX - this.scooterOffsetX;
            steerIntent = Phaser.Math.Clamp(diff / 50, -1, 1);
            if (Math.abs(steerIntent) < 0.35 && Math.abs(this.targetOffsetX) > 135 && this.targetOffsetX * this.tilt > 0)
            {
                steerIntent = Math.sign(this.targetOffsetX) * 0.85;
            }
        }

        if (this.honeyTimer > 0)
        {
            this.tilt = Phaser.Math.Linear(this.tilt, 0, 1 - Math.exp(-6.5 * dt));
            this.tiltVel *= Math.exp(-7 * dt);
        }
        else
        {
            if (Math.abs(steerIntent) > 0.05)
            {
                if (steerIntent * this.tilt > 0 && Math.abs(this.tilt) > 0.08)
                {
                    // Catch Rescue: steering toward the leaning side swiftly straightens the tower!
                    this.tiltVel -= Math.sign(this.tilt) * Math.abs(steerIntent) * 4.8 * dt;
                    if (this.tiltVel * this.tilt > 0)
                    {
                        this.tiltVel *= Math.exp(-9.0 * dt);
                    }
                }
                else if (steerIntent * this.tilt < 0 && Math.abs(this.tilt) >= 0.22)
                {
                    this.tiltVel -= steerIntent * 1.15 * dt;
                }
                else if (Math.abs(this.tilt) < 0.45)
                {
                    this.tiltVel -= steerIntent * 0.62 * dt;
                }
            }

            const gravityForce = Math.sin(this.tilt * 1.05) * (0.72 + this.stack.length * 0.09);
            this.tiltVel += gravityForce * dt;

            if (Math.abs(this.tilt) < 0.20)
            {
                this.tiltVel -= this.tilt * 1.45 * dt;
            }

            this.tiltVel *= Math.exp(-2.6 * dt);
            this.tilt += this.tiltVel * dt;
        }

        this.tilt = Phaser.Math.Clamp(this.tilt, -1.25, 1.25);
        this.maxAbsTiltReached = Math.max(this.maxAbsTiltReached, Math.abs(this.tilt));

        if (this.maxAbsTiltReached >= 0.65 && Math.abs(this.tilt) <= 0.26)
        {
            this.maxAbsTiltReached = 0;
            this.addFlipCharge(24);
            this.starMoodTimer = 0.85;
            SoundFX.playSave();
            this.emit('close-save');
        }

        if (Math.abs(this.tilt) >= 1.0 && this.honeyTimer <= 0 && this.invulnTimer <= 0)
        {
            this.spillGraceTimer += dt;
            if (this.spillGraceTimer >= 0.42)
            {
                this.spillGraceTimer = 0;
                this.invulnTimer = 1.1;
                const dropCount = this.stack.length >= 6 ? 2 : 1;
                this._spillPackages(dropCount);
            }
        }
        else
        {
            this.spillGraceTimer = Math.max(0, this.spillGraceTimer - dt * 2);
        }

        this._updateAirborneFlips(dt);
        this._updateFallingItems(dt);
        this.syncVisuals(dt);
    }

    _triggerMimicChomp ()
    {
        if (!this.hasMimicOnTop()) return;
        const mimic = this.stack[this.stack.length - 1];

        if (this.stack.length >= 2)
        {
            // Eats the package directly underneath it!
            const victimIdx = this.stack.length - 2;
            const victim = this.stack.splice(victimIdx, 1)[0];
            const pos = this.getScooterScreenPos();
            victim.sprite?.destroy();

            mimic.chompTimer = 2.5;
            mimic.squash = 0.45;
            this.tiltVel += (Math.random() < 0.5 ? -1 : 1) * 0.55;
            SoundFX.playMimicChomp();
            this.emit('mimic-chomp', { eatenName: victim.def.name, x: pos.x, y: pos.y - 90 });
            this.emit('stack-changed', this.getRegularStackCount());
        }
        else
        {
            // Mimic was the only thing left — jumps away laughing -> Game Over!
            this._spillPackages(1);
        }
    }

    _spillPackages (count)
    {
        if (this.stack.length === 0)
        {
            return;
        }

        const dir = this.tilt !== 0 ? Math.sign(this.tilt) : 1;
        const actual = Math.min(count, this.stack.length);

        for (let i = 0; i < actual; i++)
        {
            const item = this.stack.pop();
            item.sprite.setDepth(39);
            this.fallingItems.push({
                sprite: item.sprite,
                offsetX: this.scooterOffsetX + (item.localOffsetX || 0),
                vx: dir * Phaser.Math.Between(120, 210),
                z: this.hopZ + 74 + this.stack.length * 24,
                vz: Phaser.Math.Between(130, 220),
                rotVel: dir * Phaser.Math.FloatBetween(5.5, 8.5),
                life: 1.25
            });
        }

        this.tilt *= 0.35;
        this.tiltVel = -dir * 0.25;
        this.maxAbsTiltReached = 0;
        this.flipCombo = 0;
        SoundFX.playTumble();
        this.emit('stack-spilled', { lost: actual, remaining: this.getRegularStackCount() });
        this.emit('stack-changed', this.getRegularStackCount());

        const hasAirRegular = this.airborneFlips.some((f) => !f.isMimic);
        if (this.getRegularStackCount() === 0 && !hasAirRegular && !this.hasMimicOnTop())
        {
            this.dead = true;
            this.emit('all-spilled');
        }
    }

    _updateAirborneFlips (dt)
    {
        for (let i = this.airborneFlips.length - 1; i >= 0; i--)
        {
            const f = this.airborneFlips[i];
            f.elapsed += dt;
            const t = Math.min(1, f.elapsed / f.duration);

            const curOffsetX = Phaser.Math.Linear(f.startOffsetX, f.targetOffsetX, t);
            const baseArc = Phaser.Math.Linear(f.startZ, this.hopZ + 74 + this.stack.length * 24, t);
            const parabolaZ = 4 * (f.peakZ - f.startZ) * t * (1 - t);
            const z = baseArc + parabolaZ;

            const proj = this.road.project(curOffsetX, 0, z);
            f.sprite.setPosition(proj.x, proj.y);
            f.sprite.setScale(proj.scale * 1.15);
            f.sprite.setAngle(f.spinDir * t * 360 * 2);

            if (t >= 1)
            {
                const dist = Math.abs(this.scooterOffsetX - f.targetOffsetX);

                if (f.isMimic)
                {
                    if (dist > CATCH_RADIUS_PX && !this.dead)
                    {
                        // Successfully DODGED & YEETED the Mimic!
                        f.sprite.setDepth(39);
                        const awayDir = f.targetOffsetX >= this.scooterOffsetX ? 1 : -1;
                        this.fallingItems.push({
                            sprite: f.sprite,
                            offsetX: f.targetOffsetX,
                            vx: awayDir * 170,
                            z: 36,
                            vz: 210,
                            rotVel: awayDir * 9,
                            life: 1.0
                        });
                        this.flipCombo += 1;
                        this.bestCombo = Math.max(this.bestCombo, this.flipCombo);
                        this.starMoodTimer = 1.0;
                        SoundFX.playMimicYeet();
                        this.emit('mimic-yeeted', { x: proj.x, y: proj.y, combo: this.flipCombo });

                        // If Mimic was the last item, reward player with a bonus parcel so dodging never kills!
                        if (this.stack.length === 0)
                        {
                            this.addPackage('parcel', false);
                        }
                    }
                    else if (!this.dead)
                    {
                        // Accidentally caught the Mimic right back onto the stack!
                        f.sprite.setAngle(0);
                        f.sprite.setDepth(26 + this.stack.length);
                        this.stack.push({
                            def: f.def,
                            sprite: f.sprite,
                            squash: 0.35,
                            localOffsetX: 0,
                            isMimic: true,
                            chompTimer: 2.2
                        });
                        SoundFX.playMimicReveal();
                        this.emit('mimic-recaught', { x: proj.x, y: proj.y });
                    }
                    this.airborneFlips.splice(i, 1);
                    continue;
                }

                // Normal package catch check
                if (dist <= CATCH_RADIUS_PX && !this.dead)
                {
                    f.sprite.setAngle(0);
                    f.sprite.setDepth(26 + this.stack.length);
                    const entry = {
                        def: f.def,
                        sprite: f.sprite,
                        squash: 0.42,
                        localOffsetX: 0,
                        isMimic: false,
                        chompTimer: 0
                    };
                    if (this.hasMimicOnTop())
                    {
                        const m = this.stack.pop();
                        this.stack.push(entry);
                        this.stack.push(m);
                    }
                    else
                    {
                        this.stack.push(entry);
                    }
                    this.maxStackSeen = Math.max(this.maxStackSeen, this.getRegularStackCount());

                    this.tilt *= 0.35;
                    this.tiltVel *= 0.25;
                    this.spillGraceTimer = 0;
                    this.flipCombo += 1;
                    this.bestCombo = Math.max(this.bestCombo, this.flipCombo);
                    this.starMoodTimer = 1.05;

                    SoundFX.playFlipCatch(this.flipCombo);
                    this.emit('flip-catch', { combo: this.flipCombo, pkg: f.def, x: proj.x, y: proj.y });
                    this.emit('stack-changed', this.getRegularStackCount());
                }
                else
                {
                    f.sprite.setDepth(39);
                    const missDir = f.targetOffsetX >= this.scooterOffsetX ? 1 : -1;
                    this.fallingItems.push({
                        sprite: f.sprite,
                        offsetX: f.targetOffsetX,
                        vx: missDir * 110,
                        z: 36,
                        vz: 165,
                        rotVel: missDir * 7,
                        life: 1.1
                    });
                    this.flipCombo = 0;
                    SoundFX.playTumble();
                    this.emit('flip-miss', { x: proj.x, y: proj.y });

                    const remainingAir = this.airborneFlips.some((item, idx) => idx !== i && !item.isMimic);
                    if (this.getRegularStackCount() === 0 && !remainingAir && !this.hasMimicOnTop())
                    {
                        this.airborneFlips.splice(i, 1);
                        this.dead = true;
                        this.emit('all-spilled');
                        continue;
                    }
                }

                this.airborneFlips.splice(i, 1);
            }
        }
    }

    _updateFallingItems (dt)
    {
        for (let i = this.fallingItems.length - 1; i >= 0; i--)
        {
            const item = this.fallingItems[i];
            item.life -= dt;
            item.offsetX += item.vx * dt;
            item.z += item.vz * dt;
            item.vz -= 780 * dt;

            if (item.z < 0)
            {
                item.z = 0;
                item.vz = Math.abs(item.vz) * 0.42;
                item.vx *= 0.72;
            }

            const proj = this.road.project(item.offsetX, -0.4, item.z);
            item.sprite.setPosition(proj.x, proj.y);
            item.sprite.setScale(proj.scale * 1.15);
            item.sprite.rotation += item.rotVel * dt;
            item.sprite.setAlpha(Phaser.Math.Clamp(item.life * 2, 0, 1));

            if (item.life <= 0)
            {
                item.sprite.destroy();
                this.fallingItems.splice(i, 1);
            }
        }
    }

    _getMood ()
    {
        if (this.starMoodTimer > 0) return 'star';
        if (this.slipTimer > 0 || Math.abs(this.tilt) >= 0.65 || this.hasMimicOnTop()) return 'panic';
        if (Math.abs(this.tilt) >= 0.36) return 'focus';
        return 'happy';
    }

    syncVisuals (dt = 0)
    {
        const wheelFrame = Math.floor(this.animClock * 11) % 2;
        const pkgFrame = Math.floor(this.animClock * 3.5) % 2;
        const mood = this._getMood();

        const baseProj = this.road.project(this.scooterOffsetX, 0, this.hopZ);

        // Warm Scooter Headlight beam on the road at dusk & night!
        this.headlightGfx.clear();
        const night = this.road.getNightFactor ? this.road.getNightFactor() : 0;
        if (night > 0.2 && !this.dead)
        {
            const beamStart = this.road.project(this.scooterOffsetX, 0.2, 8);
            const beamFarL = this.road.project(this.scooterOffsetX - 64, 15, 2);
            const beamFarR = this.road.project(this.scooterOffsetX + 64, 15, 2);
            const beamAlpha = Phaser.Math.Clamp((night - 0.2) * 0.45, 0, 0.36);

            this.headlightGfx.fillStyle(0xfff3b0, beamAlpha);
            this.headlightGfx.fillTriangle(
                beamStart.x, beamStart.y,
                beamFarL.x, beamFarL.y,
                beamFarR.x, beamFarR.y
            );
        }

        // Ground shadow
        const shadowProj = this.road.project(this.scooterOffsetX, 0, 0);
        const shadowScale = baseProj.scale * 1.45 * Phaser.Math.Clamp(1 - this.hopZ / 260, 0.5, 1);
        this.shadowSprite.setPosition(shadowProj.x, shadowProj.y + 2);
        this.shadowSprite.setScale(shadowScale);

        const texKey = `hamster_${this.skinId}_${mood}_${wheelFrame}`;
        if (this.scooterSprite.texture.key !== texKey)
        {
            this.scooterSprite.setTexture(texKey);
        }

        const blinkAlpha = this.invulnTimer > 0 && Math.floor(this.animClock * 16) % 2 === 0 ? 0.55 : 1;
        this.scooterSprite.setAlpha(blinkAlpha);
        this.scooterSprite.setPosition(baseProj.x, baseProj.y + 4);

        const steerLean = Phaser.Math.Clamp(this.scooterVx / 480, -1, 1) * 9;
        this.scooterSprite.setScale(baseProj.scale * 1.15);
        this.scooterSprite.setAngle(steerLean + this.tilt * 4);

        // Honey Shield glowing aura
        this.auraGfx.clear();
        if (this.honeyTimer > 0)
        {
            const pulse = 1 + Math.sin(this.animClock * 8) * 0.08;
            this.auraGfx.lineStyle(4, 0xffd166, 0.85);
            this.auraGfx.strokeCircle(baseProj.x, baseProj.y - 38 * baseProj.scale, 52 * baseProj.scale * pulse);
        }

        // Banana dizzy spinning stars above hamster head
        this.dizzyGfx.clear();
        if (this.slipTimer > 0 && !this.dead)
        {
            for (let s = 0; s < 3; s++)
            {
                const a = this.animClock * 9 + s * ((Math.PI * 2) / 3);
                const sx = baseProj.x + Math.cos(a) * 32 * baseProj.scale;
                const sy = baseProj.y - 76 * baseProj.scale + Math.sin(a) * 7 * baseProj.scale;
                this.dizzyGfx.fillStyle(0xffd166, 1);
                this.dizzyGfx.fillRect(sx - 4, sy - 4, 8, 8);
            }
        }

        // Target landing rings (RED = Dodge Mimic! / GREEN-GOLD = Catch Parcel!)
        this.targetGfx.clear();
        for (const f of this.airborneFlips)
        {
            const tProj = this.road.project(f.targetOffsetX, 0, 2);
            const inRange = Math.abs(this.scooterOffsetX - f.targetOffsetX) <= CATCH_RADIUS_PX;
            const ringColor = f.isMimic
                ? 0xff4d6d
                : (inRange ? 0x6ecb63 : 0xffd166);
            const pulse = 0.85 + Math.sin(this.animClock * 14) * 0.15;
            const rx = 44 * tProj.scale * pulse;
            const ry = 16 * tProj.scale * pulse;

            this.targetGfx.fillStyle(ringColor, f.isMimic ? 0.36 : 0.28);
            this.targetGfx.fillEllipse(tProj.x, tProj.y, rx * 2, ry * 2);
            this.targetGfx.lineStyle(4, ringColor, 0.95);
            this.targetGfx.strokeEllipse(tProj.x, tProj.y, rx * 2, ry * 2);
        }

        // Stack packages from bottom tray up with curved 2.5D whip-lean
        let cumZ = this.hopZ + 72;
        let topScreenX = baseProj.x;
        let topScreenY = baseProj.y - 50;

        for (let i = 0; i < this.stack.length; i++)
        {
            const item = this.stack[i];
            if (item.squash > 0)
            {
                item.squash = Math.max(0, item.squash - dt * 2.2);
            }

            let pKey = `pkg_${item.def.id}_${pkgFrame}`;
            if (item.isMimic)
            {
                pKey = item.chompTimer <= 0.55 ? 'pkg_mimic_chomp' : `pkg_mimic_${pkgFrame}`;
            }
            else if (item.def.id === 'kitty' && (Math.abs(this.tilt) >= 0.52 || this.hasMimicOnTop()))
            {
                pKey = 'pkg_kitty_panic';
            }

            if (item.sprite.texture.key !== pKey)
            {
                item.sprite.setTexture(pKey);
            }

            const layerRatio = (i + 1) / Math.max(3, this.stack.length);
            const swayCurve = Math.sin(this.tilt * 0.85) * (18 + i * 16) * (0.65 + layerRatio * 0.65);
            const microFlutter = Math.sin(this.wobbleWave + i * 0.6) * (1.2 + Math.abs(this.tilt) * 3.5);
            const mimicShake = item.isMimic ? Math.sin(this.animClock * 24) * 3.5 : 0;
            const localX = swayCurve + microFlutter + mimicShake;
            item.localOffsetX = localX;

            const boxProj = this.road.project(this.scooterOffsetX + localX, 0, cumZ);
            const sx = baseProj.scale * 1.12 * (1 + item.squash * 0.35);
            const sy = baseProj.scale * 1.12 * (1 - item.squash * 0.25);

            item.sprite.setPosition(boxProj.x, boxProj.y);
            item.sprite.setScale(sx, sy);
            item.sprite.setAngle(this.tilt * (7 + i * 3.4));
            item.sprite.setAlpha(blinkAlpha);
            item.sprite.setDepth(26 + i);

            cumZ += item.def.heightPx;
            topScreenX = boxProj.x;
            topScreenY = boxProj.y - item.def.heightPx * baseProj.scale;
        }

        // Urgent danger label above top box (Mimic countdown or extreme tilt!)
        if (this.hasMimicOnTop() && this.stack.length > 0)
        {
            const top = this.stack[this.stack.length - 1];
            this.panicLabel.setText(top.chompTimer <= 0.65 ? 'CHOMP!' : 'YEET!').setColor('#FF4D6D').setVisible(true);
            this.panicLabel.setPosition(topScreenX, topScreenY - 22 + Math.sin(this.animClock * 22) * 4);
        }
        else if (Math.abs(this.tilt) >= 0.68 && this.honeyTimer <= 0 && this.stack.length > 0)
        {
            this.panicLabel.setText('!').setColor('#FF3B5C').setVisible(true);
            this.panicLabel.setPosition(topScreenX, topScreenY - 18 + Math.sin(this.animClock * 18) * 4);
        }
        else
        {
            this.panicLabel.setVisible(false);
        }
    }

    getRescueHintDir ()
    {
        if (this.honeyTimer > 0 || this.dead) return 0;
        if (this.tilt > 0.34) return 1;
        if (this.tilt < -0.34) return -1;
        return 0;
    }

    getScooterScreenPos ()
    {
        return this.road.project(this.scooterOffsetX, 0, this.hopZ);
    }

    destroy ()
    {
        this.headlightGfx?.destroy();
        this.shadowSprite?.destroy();
        this.targetGfx?.destroy();
        this.auraGfx?.destroy();
        this.scooterSprite?.destroy();
        this.dizzyGfx?.destroy();
        this.panicLabel?.destroy();
        this.stack.forEach((s) => s.sprite?.destroy());
        this.airborneFlips.forEach((f) => f.sprite?.destroy());
        this.fallingItems.forEach((f) => f.sprite?.destroy());
        this.stack = [];
        this.airborneFlips = [];
        this.fallingItems = [];
        this.removeAllListeners();
    }
}
