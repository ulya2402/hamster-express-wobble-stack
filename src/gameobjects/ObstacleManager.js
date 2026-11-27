import Phaser from 'phaser';
import { HORIZON_DIST } from './RoadRenderer';

const LANE_OFFSETS = [-122, 0, 122];

/**
 * Dynamic, high-excitement pattern spawner:
 * - Hazard obstacles (Cones, Striped Road Barriers, Waddling Ducks) lose 1 box on impact!
 * - Banana Peel traps cause slippery icy drift + wobbles.
 * - Sneaky Mimic Trap gift boxes peek glowing yellow eyes before hopping onto your stack.
 * - Speed Bumps, Puddles, Wind Clouds, Mystery Parcels & Honey Shields keep every second engaging.
 */
export class ObstacleManager
{
    constructor (scene, road)
    {
        this.scene = scene;
        this.road = road;
        this.items = [];
        this.windGfx = scene.add.graphics().setDepth(16);

        this.nextSpawnDist = 22;
        this.animClock = 0;
    }

    update (dt, distanceMeters, wobbleStack, callbacks)
    {
        this.animClock += dt;

        // Spawn brisk patterns ahead (gap tightens smoothly from 20m down to 13.5m!)
        while (this.nextSpawnDist <= distanceMeters + HORIZON_DIST)
        {
            const gap = this._spawnPattern(this.nextSpawnDist);
            this.nextSpawnDist += gap;
        }

        this.windGfx.clear();

        for (let i = this.items.length - 1; i >= 0; i--)
        {
            const item = this.items[i];
            const d = item.worldDist - distanceMeters;

            if (d < -8)
            {
                this._destroyItem(item);
                this.items.splice(i, 1);
                continue;
            }

            // Waddling rubber duck crossing lanes
            if (item.type === 'duck')
            {
                if (item.bounced)
                {
                    item.bounceZ += item.bounceVz * dt;
                    item.bounceVz -= 700 * dt;
                    item.offsetX += item.bounceVx * dt;
                }
                else
                {
                    item.offsetX += item.duckDir * 78 * dt;
                    if (item.offsetX > 142) item.duckDir = -1;
                    if (item.offsetX < -142) item.duckDir = 1;
                }
            }

            const zLift = (item.type === 'parcel' || item.type === 'honey' || item.type === 'mimic')
                ? 10 + Math.sin(this.animClock * 5 + item.worldDist) * 7
                : (item.bounceZ || 0);

            const proj = this.road.project(item.offsetX, d, zLift);

            // Animate multi-frame sprites
            if (item.type === 'coin')
            {
                const cf = Math.floor(this.animClock * 9 + item.worldDist) % 4;
                const tex = `pickup_coin_${cf}`;
                if (item.sprite.texture.key !== tex) item.sprite.setTexture(tex);
            }
            else if (item.type === 'mimic')
            {
                // Subtly peek monster eyes periodically so observant players can dodge!
                const mf = (Math.floor(this.animClock * 3.2 + item.worldDist) % 3 === 0) ? 1 : 0;
                const tex = `pickup_mimic_${mf}`;
                if (item.sprite.texture.key !== tex) item.sprite.setTexture(tex);
            }
            else if (item.type === 'duck')
            {
                const df = Math.floor(this.animClock * 6) % 2;
                const tex = `obs_duck_${df}`;
                if (item.sprite.texture.key !== tex) item.sprite.setTexture(tex);
                item.sprite.setFlipX(item.duckDir < 0);
            }
            else if (item.type === 'wind')
            {
                const wf = Math.floor(this.animClock * 5) % 2;
                const tex = `obs_wind_${wf}`;
                if (item.sprite.texture.key !== tex) item.sprite.setTexture(tex);
                item.sprite.setFlipX(item.windDir < 0);

                if (d > -2 && d < 32)
                {
                    const startP = this.road.project(item.offsetX, d, 24);
                    const endP = this.road.project(-item.offsetX * 0.75, d, 24);
                    this.windGfx.lineStyle(Math.max(2, 4 * proj.scale), 0xffffff, 0.55);
                    for (let s = 0; s < 3; s++)
                    {
                        const yOff = (s - 1) * 11 * proj.scale;
                        const wave = Math.sin(this.animClock * 12 + s * 2) * 16 * proj.scale;
                        this.windGfx.lineBetween(startP.x, startP.y + yOff, endP.x + wave, endP.y + yOff);
                    }
                }
            }

            const visibleOnRoad = d < HORIZON_DIST - 1;
            const horizonAlpha = d > HORIZON_DIST - 9
                ? Phaser.Math.Clamp((HORIZON_DIST - 1 - d) / 8, 0, 1)
                : 1;

            item.sprite.setPosition(proj.x, proj.y);
            item.sprite.setScale(proj.scale * item.baseScale);
            item.sprite.setVisible(visibleOnRoad);
            item.sprite.setAlpha(horizonAlpha);

            const flat = item.type === 'puddle' || item.type === 'bump' || item.type === 'banana';
            const depthOrder = flat ? 11 : Math.round(22 - d * 0.25);
            item.sprite.setDepth(Phaser.Math.Clamp(depthOrder, 10, 23));

            if (item.shadow)
            {
                const sProj = this.road.project(item.offsetX, d, 0);
                item.shadow.setPosition(sProj.x, sProj.y + 2);
                item.shadow.setScale(sProj.scale * 0.85);
                item.shadow.setDepth(10);
                item.shadow.setVisible(visibleOnRoad);
                item.shadow.setAlpha(horizonAlpha);
            }

            if (item.type === 'wind' && Math.abs(d) <= 4.2)
            {
                wobbleStack.applyWind(item.windDir, dt);
                if (!item.triggered)
                {
                    item.triggered = true;
                    callbacks.onWind?.(proj.x, proj.y);
                }
            }

            if (!item.triggered && item.type !== 'wind' && d <= 1.8 && d >= -1.5)
            {
                const dx = Math.abs(wobbleStack.scooterOffsetX - item.offsetX);
                if (dx <= item.hitRadius)
                {
                    item.triggered = true;
                    this._handleHit(item, proj, wobbleStack, callbacks);
                    if (item.removeOnHit)
                    {
                        this._destroyItem(item);
                        this.items.splice(i, 1);
                    }
                }
            }
        }
    }

    _handleHit (item, proj, wobbleStack, callbacks)
    {
        switch (item.type)
        {
            case 'coin':
                callbacks.onCoin?.(proj.x, proj.y);
                break;
            case 'bump':
                wobbleStack.applyBump();
                callbacks.onBump?.(proj.x, proj.y);
                break;
            case 'puddle':
                wobbleStack.applySplash();
                callbacks.onPuddle?.(proj.x, proj.y);
                break;
            case 'banana':
            {
                const res = wobbleStack.applyBananaSlip(2.0);
                callbacks.onBanana?.(proj.x, proj.y, res);
                break;
            }
            case 'cone':
            case 'barrier':
            {
                const res = wobbleStack.applyHazardHit();
                if (res === 'smashed')
                {
                    item.removeOnHit = true;
                }
                callbacks.onHazard?.(proj.x, proj.y, item.type, res);
                break;
            }
            case 'duck':
            {
                item.bounced = true;
                item.bounceVz = 310;
                item.bounceVx = (item.offsetX >= wobbleStack.scooterOffsetX ? 1 : -1) * 230;
                const res = wobbleStack.applyHazardHit();
                callbacks.onDuck?.(proj.x, proj.y, res);
                break;
            }
            case 'honey':
                wobbleStack.activateHoneyShield(5.5);
                callbacks.onHoney?.(proj.x, proj.y);
                break;
            case 'parcel':
                callbacks.onParcel?.(proj.x, proj.y);
                break;
            case 'mimic':
            {
                const res = wobbleStack.attachMimic();
                callbacks.onMimicTrap?.(proj.x, proj.y, res);
                break;
            }
        }
    }

    _spawnPattern (dist)
    {
        // Tighter, lively pacing as player goes further
        const difficulty = Phaser.Math.Clamp(dist / 650, 0, 1);
        const baseGap = Phaser.Math.Linear(20, 13.5, difficulty);
        const roll = Math.random();

        // 1. Dodge Wave: Cones & Striped Barriers (never blocks all 3 lanes!)
        if (roll < 0.28)
        {
            const openLane = Phaser.Math.Between(0, 2);
            const blockTwo = dist > 90 && Math.random() < (0.4 + difficulty * 0.35);

            for (let lane = 0; lane < 3; lane++)
            {
                if (lane === openLane) continue;
                if (!blockTwo && lane !== (openLane + 1) % 3) continue;
                const kind = Math.random() < 0.48 ? 'barrier' : 'cone';
                this._addItem(kind, dist, LANE_OFFSETS[lane], {
                    hitRadius: kind === 'barrier' ? 50 : 42,
                    removeOnHit: false,
                    baseScale: kind === 'barrier' ? 1.05 : 1.15
                });
            }
            // Reward coins in the safe open lane!
            this._addItem('coin', dist, LANE_OFFSETS[openLane], { hitRadius: 48, removeOnHit: true, baseScale: 1.05, hasShadow: true });
            this._addItem('coin', dist + 5, LANE_OFFSETS[openLane], { hitRadius: 48, removeOnHit: true, baseScale: 1.05, hasShadow: true });
            return baseGap;
        }

        // 2. Tempting Banana Peel + Coin Line
        if (roll < 0.48)
        {
            const trapLane = Phaser.Math.Between(0, 2);
            const safeLane = (trapLane + (Math.random() < 0.5 ? 1 : 2)) % 3;
            this._addItem('banana', dist, LANE_OFFSETS[trapLane], {
                hitRadius: 44,
                removeOnHit: true,
                baseScale: 1.12,
                hasShadow: true
            });
            // Put coin right behind banana as cheeky bait + safer coins next lane
            this._addItem('coin', dist + 5, LANE_OFFSETS[trapLane], { hitRadius: 48, removeOnHit: true, baseScale: 1.05, hasShadow: true });
            this._addItem('coin', dist + 2, LANE_OFFSETS[safeLane], { hitRadius: 48, removeOnHit: true, baseScale: 1.05, hasShadow: true });
            return baseGap;
        }

        // 3. Mystery Gift OR Sneaky Chompy Mimic Trap!
        if (roll < 0.68)
        {
            const giftLane = Phaser.Math.Between(0, 2);
            const altLane = (giftLane + 1) % 3;
            const isMimicTrap = dist > 55 && Math.random() < (0.38 + difficulty * 0.2);

            if (isMimicTrap)
            {
                this._addItem('mimic', dist, LANE_OFFSETS[giftLane], {
                    hitRadius: 48,
                    removeOnHit: true,
                    baseScale: 1.15,
                    hasShadow: true
                });
                this._addItem('coin', dist + 2, LANE_OFFSETS[altLane], { hitRadius: 48, removeOnHit: true, baseScale: 1.05, hasShadow: true });
            }
            else
            {
                const kind = Math.random() < 0.68 ? 'parcel' : 'honey';
                this._addItem(kind, dist, LANE_OFFSETS[giftLane], {
                    hitRadius: 50,
                    removeOnHit: true,
                    baseScale: 1.15,
                    hasShadow: true
                });
                this._addItem('cone', dist, LANE_OFFSETS[(giftLane + 2) % 3], { hitRadius: 42, removeOnHit: false, baseScale: 1.15 });
            }
            return baseGap + 2;
        }

        // 4. Speed Bump Stunt Ramp + Puddle Mix
        if (roll < 0.85)
        {
            const bumpLane = Phaser.Math.Between(0, 2);
            const puddleLane = (bumpLane + 1) % 3;
            this._addItem('bump', dist, LANE_OFFSETS[bumpLane], { hitRadius: 56, removeOnHit: false, baseScale: 1.05 });
            this._addItem('coin', dist + 5, LANE_OFFSETS[bumpLane], { hitRadius: 48, removeOnHit: true, baseScale: 1.05, hasShadow: true });
            this._addItem('puddle', dist + 3, LANE_OFFSETS[puddleLane], { hitRadius: 48, removeOnHit: false, baseScale: 1.15 });
            return baseGap;
        }

        // 6. Waddling Rubber Duck OR Puffing Wind Cloud
        if (dist > 60 && Math.random() < 0.55)
        {
            const startSide = Math.random() < 0.5 ? -1 : 1;
            this._addItem('duck', dist, startSide * 105, {
                hitRadius: 44,
                removeOnHit: false,
                baseScale: 1.15,
                duckDir: -startSide,
                bounceZ: 0,
                bounceVz: 0,
                bounceVx: 0
            });
            return baseGap + 2;
        }

        const windFromLeft = Math.random() < 0.5;
        this._addItem('wind', dist, windFromLeft ? -168 : 168, {
            hitRadius: 0,
            removeOnHit: false,
            baseScale: 1.18,
            windDir: windFromLeft ? 1 : -1
        });
        return baseGap + 2;
    }

    _addItem (type, worldDist, offsetX, extra = {})
    {
        const texMap = {
            coin: 'pickup_coin_0',
            bump: 'obs_bump',
            puddle: 'obs_puddle',
            banana: 'obs_banana',
            cone: 'obs_cone',
            barrier: 'obs_barrier',
            duck: 'obs_duck_0',
            wind: 'obs_wind_0',
            honey: 'pickup_honey',
            parcel: 'pickup_parcel',
            mimic: 'pickup_mimic_0'
        };

        const flat = type === 'puddle' || type === 'bump' || type === 'banana';
        const originY = flat ? 0.65 : 1;
        const sprite = this.scene.add.image(0, 0, texMap[type]).setOrigin(0.5, originY);
        const shadow = extra.hasShadow
            ? this.scene.add.image(0, 0, 'shadow_oval').setOrigin(0.5, 0.5)
            : null;

        this.items.push({
            type,
            worldDist,
            offsetX,
            sprite,
            shadow,
            triggered: false,
            ...extra
        });
    }

    _destroyItem (item)
    {
        item.sprite?.destroy();
        item.shadow?.destroy();
    }

    destroy ()
    {
        for (const item of this.items)
        {
            this._destroyItem(item);
        }
        this.items = [];
        this.windGfx?.destroy();
    }
}
