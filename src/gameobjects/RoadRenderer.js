import Phaser from 'phaser';
import { sampleDayNightPalette } from '../data/GameData';

export const CAM_DEPTH = 26;
export const HORIZON_DIST = 52;
export const ROAD_HALF_WIDTH = 208;
export const DAY_CYCLE_SECONDS = 52;

/**
 * Renders a living 2.5D pixel-art diorama with a continuous smooth Day-Night cycle
 * (Morning -> Sunset -> Twilight -> Starry Night -> Dawn), lush flanking green meadows,
 * scrolling trees/cottages/sheep/street-lamps, spinning sky islands, bird flocks,
 * propeller airplane fly-bys, twinkling stars, and night fireflies.
 */
export class RoadRenderer
{
    constructor (scene, initialPhase = 0.03)
    {
        this.scene = scene;
        this.scrollMeters = 0;
        this.speedRatio = 1;
        this.animClock = 0;
        this.dayClock = initialPhase * DAY_CYCLE_SECONDS;
        this.currentPalette = sampleDayNightPalette(initialPhase);

        this.skyGfx = scene.add.graphics().setDepth(0);
        this.starsGfx = scene.add.graphics().setDepth(1);
        this.moonSprite = scene.add.image(0, 0, 'pixel_moon').setDepth(2).setVisible(false);
        this.sceneryContainer = scene.add.container(0, 0).setDepth(3);
        this.contrailGfx = scene.add.graphics().setDepth(4);
        this.lampGlowGfx = scene.add.graphics().setDepth(6);
        this.roadGfx = scene.add.graphics().setDepth(8);
        this.fireflyGfx = scene.add.graphics().setDepth(10);

        this.props = [];
        this.birds = [];
        this.roadsideProps = [];
        this.meadowProps = [];
        this.underClouds = [];
        this.contrails = [];
        this.stars = [];
        this.fireflies = [];

        this._lastWidth = 0;
        this._lastHeight = 0;
        this._skyCacheKey = '';

        this._initStarsAndFireflies();
        this._initParallaxProps();
        this._initLivingSkyEntities();
        this._initRoadAndMeadowProps();
        this.resize();
    }

    _initStarsAndFireflies ()
    {
        // 36 deterministic stars for starry night sky
        for (let i = 0; i < 36; i++)
        {
            const hx = ((i * 73 + 19) % 97) / 97;
            const hy = ((i * 41 + 11) % 89) / 89;
            this.stars.push({
                xFrac: hx,
                yFrac: hy,
                size: (i % 4 === 0) ? 4 : 2,
                phase: i * 0.7
            });
        }

        // 12 gentle meadow fireflies
        for (let i = 0; i < 12; i++)
        {
            this.fireflies.push({
                side: i % 2 === 0 ? -1 : 1,
                xBase: 0.12 + ((i * 29) % 70) / 220,
                yFrac: 0.35 + ((i * 19) % 55) / 100,
                phase: i * 1.1
            });
        }
    }

    _initParallaxProps ()
    {
        const defs = [
            { key: 'cloud_big', side: -1, yFrac: 0.12, speed: 9, scale: 1.0, upperCloud: true, baseX: -180 },
            { key: 'cloud_small', side: 1, yFrac: 0.10, speed: 6.5, scale: 0.95, upperCloud: true, baseX: 190 },
            { key: 'balloon_pixel', side: -1, yFrac: 0.22, speed: 0, scale: 0.95, bob: true },
            { key: 'balloon_pixel', side: 1, yFrac: 0.19, speed: 0, scale: 0.85, bob: true },
            { key: 'cloud_big', side: -1, yFrac: 0.30, speed: 0, scale: 0.9, bob: true },
            { key: 'island_windmill', side: 1, yFrac: 0.33, speed: 0, scale: 0.95, bob: true, hasBlades: true }
        ];

        defs.forEach((d, idx) => {
            const spr = this.scene.add.image(0, 0, d.key)
                .setScale(d.scale)
                .setDepth(3);
            this.sceneryContainer.add(spr);

            let blades = null;
            if (d.hasBlades)
            {
                blades = this.scene.add.image(0, 0, 'windmill_blades')
                    .setScale(d.scale)
                    .setDepth(4);
                this.sceneryContainer.add(blades);
            }

            this.props.push({
                sprite: spr,
                blades,
                ...d,
                phase: idx * 1.15,
                driftOffset: d.baseX || 0
            });
        });

        for (let i = 0; i < 4; i++)
        {
            const side = i % 2 === 0 ? -1 : 1;
            const c = this.scene.add.image(0, 0, 'cloud_puff_under')
                .setDepth(6)
                .setAlpha(0.82);
            this.underClouds.push({
                sprite: c,
                side,
                dist: 12 + i * 11,
                phase: i * 1.4
            });
        }
    }

    _initLivingSkyEntities ()
    {
        this.planeSprite = this.scene.add.image(-200, 80, 'plane_0')
            .setDepth(5)
            .setScale(0.95)
            .setVisible(false);
        this.planeState = {
            active: false,
            timer: 1.0,
            dir: 1,
            x: 0,
            y: 80,
            speed: 135,
            trailAccum: 0
        };

        const flockConfigs = [
            { count: 3, dir: 1, speed: 46, yFrac: 0.14, x: 80 },
            { count: 2, dir: -1, speed: 38, yFrac: 0.24, x: 420 }
        ];

        flockConfigs.forEach((fc, fIdx) => {
            for (let i = 0; i < fc.count; i++)
            {
                const spr = this.scene.add.image(0, 0, 'bird_0')
                    .setDepth(4)
                    .setScale(0.82);
                this.sceneryContainer.add(spr);
                this.birds.push({
                    sprite: spr,
                    flockIdx: fIdx,
                    memberIdx: i,
                    dir: fc.dir,
                    speed: fc.speed,
                    yFrac: fc.yFrac,
                    baseX: fc.x - i * 28 * fc.dir,
                    yOff: i * 11,
                    flapOffset: i * 0.4 + fIdx
                });
            }
        });
    }

    _initRoadAndMeadowProps ()
    {
        // Near verge: Street Lamps, Bollards, Wildflowers
        const vergeSpacing = 13;
        const vergeCount = 10;
        for (let i = 0; i < vergeCount; i++)
        {
            const isLamp = i % 3 === 0;
            const leftKey = isLamp ? 'road_lamp_day' : (i % 2 === 0 ? 'road_post' : 'road_flower');
            const rightKey = (i + 1) % 3 === 0 ? 'road_lamp_day' : (i % 2 === 0 ? 'road_flower' : 'road_post');
            const left = this.scene.add.image(0, 0, leftKey).setOrigin(0.5, 1).setDepth(9);
            const right = this.scene.add.image(0, 0, rightKey).setOrigin(0.5, 1).setDepth(9);
            this.roadsideProps.push({
                slot: i,
                spacing: vergeSpacing,
                count: vergeCount,
                left,
                right,
                leftIsLamp: isLamp,
                rightIsLamp: (i + 1) % 3 === 0
            });
        }

        // Lush Meadow Scenic Nature: Pine Trees, Cherry Blossoms, Wildflowers & Grazing Sheep!
        const meadowSpacing = 15;
        const meadowCount = 9;
        const types = ['tree_pine', 'tree_blossom', 'meadow_sheep', 'road_flower', 'tree_pine', 'tree_blossom'];
        for (let i = 0; i < meadowCount; i++)
        {
            const lType = types[i % types.length];
            const rType = types[(i + 2) % types.length];
            const leftOff = (i % 2 === 0 ? -345 : -460);
            const rightOff = (i % 2 === 0 ? 450 : 340);

            const left = this.scene.add.image(0, 0, lType).setOrigin(0.5, 1).setDepth(7);
            const right = this.scene.add.image(0, 0, rType).setOrigin(0.5, 1).setDepth(7);

            this.meadowProps.push({
                slot: i,
                spacing: meadowSpacing,
                count: meadowCount,
                left,
                right,
                leftOff,
                rightOff
            });
        }
    }

    getDayPhase ()
    {
        return ((this.dayClock / DAY_CYCLE_SECONDS) % 1 + 1) % 1;
    }

    getNightFactor ()
    {
        return this.currentPalette?.nightFactor || 0;
    }

    setDayPhase (phase01)
    {
        this.dayClock = phase01 * DAY_CYCLE_SECONDS;
        this.currentPalette = sampleDayNightPalette(this.getDayPhase());
        this._skyCacheKey = '';
    }

    getLayout ()
    {
        const view = this.scene.scale.getViewPort(this.scene.cameras.main);
        const w = view.width;
        const h = view.height;
        const centerX = view.centerX;
        const isLandscape = w > h;

        const horizonY = view.y + Math.max(isLandscape ? 140 : 185, h * (isLandscape ? 0.19 : 0.21));
        const playerY = view.bottom - Math.max(isLandscape ? 175 : 230, h * (isLandscape ? 0.22 : 0.22));
        const maxPlayerHalf = Math.min(ROAD_HALF_WIDTH, w * 0.39);

        return {
            view,
            width: w,
            height: h,
            centerX,
            horizonY,
            playerY,
            roadHalfWidth: maxPlayerHalf,
            isLandscape
        };
    }

    project (offsetX, distAheadMeters, zHeightPx = 0)
    {
        const layout = this.getLayout();
        const clampedD = Math.max(-10, distAheadMeters);
        const scale = CAM_DEPTH / (CAM_DEPTH + clampedD);
        const minScale = CAM_DEPTH / (CAM_DEPTH + HORIZON_DIST);
        const u = (scale - minScale) / (1 - minScale);

        const groundY = layout.horizonY + (layout.playerY - layout.horizonY) * u;
        const xScaleFactor = layout.roadHalfWidth / ROAD_HALF_WIDTH;
        const x = layout.centerX + offsetX * xScaleFactor * scale;
        const y = groundY - zHeightPx * scale;

        return {
            x,
            y,
            groundY,
            scale: scale * xScaleFactor,
            rawScale: scale,
            u,
            visible: distAheadMeters <= HORIZON_DIST + 2 && distAheadMeters >= -10
        };
    }

    resize ()
    {
        const layout = this.getLayout();
        this._lastWidth = layout.width;
        this._lastHeight = layout.height;
        this._skyCacheKey = '';
        this.currentPalette = sampleDayNightPalette(this.getDayPhase());
        this._drawSkyAndMeadow(layout);
        this._updateNightAtmosphere(layout);
        this._updateParallax(0, layout);
        this._updateAmbientSky(0, layout);
        this._drawRoad(layout);
        this._updateRoadsideAndMeadowProps(layout);
    }

    update (dt, speedMetersPerSec, distanceMeters)
    {
        this.animClock += dt;
        this.dayClock += dt;
        this.scrollMeters = distanceMeters;
        this.speedRatio = Phaser.Math.Clamp(speedMetersPerSec / 22, 0.7, 1.8);
        this.currentPalette = sampleDayNightPalette(this.getDayPhase());

        const layout = this.getLayout();
        if (layout.width !== this._lastWidth || layout.height !== this._lastHeight)
        {
            this._lastWidth = layout.width;
            this._lastHeight = layout.height;
            this._skyCacheKey = '';
        }

        this._drawSkyAndMeadow(layout);
        this._updateNightAtmosphere(layout);
        this._updateParallax(dt, layout);
        this._updateAmbientSky(dt, layout);
        this._drawRoad(layout);
        this._updateRoadsideAndMeadowProps(layout);
    }

    _drawSkyAndMeadow (layout)
    {
        const { view, horizonY, centerX } = layout;
        const phase = this.getDayPhase();
        const key = `${Math.round(view.width)}x${Math.round(view.height)}_${Math.round(phase * 140)}`;
        if (this._skyCacheKey === key)
        {
            return;
        }
        this._skyCacheKey = key;

        const g = this.skyGfx;
        const cols = this.currentPalette;
        g.clear();

        // 1. Sky gradient bands above horizon
        const skyH = Math.ceil(horizonY - view.y + 8);
        const skyBands = 8;
        const skyBandH = Math.ceil(skyH / skyBands);
        for (let i = 0; i < skyBands; i++)
        {
            const t = i / (skyBands - 1);
            const cFrom = t < 0.5 ? cols.skyTop : cols.skyMid;
            const cTo = t < 0.5 ? cols.skyMid : cols.skyBot;
            const localT = t < 0.5 ? t * 2 : (t - 0.5) * 2;
            const col1 = Phaser.Display.Color.IntegerToColor(cFrom);
            const col2 = Phaser.Display.Color.IntegerToColor(cTo);
            const m = Phaser.Display.Color.Interpolate.ColorWithColor(col1, col2, 100, Math.round(localT * 100));
            g.fillStyle(Phaser.Display.Color.GetColor(m.r, m.g, m.b), 1);
            g.fillRect(view.x, view.y + i * skyBandH, view.width, skyBandH + 1);
        }

        // 2. Solar arc during daytime (sets cleanly behind mountains around phase 0.44)
        if (phase < 0.48 || phase > 0.88)
        {
            const sunArcT = phase < 0.48 ? phase / 0.48 : (phase - 0.88) / 0.6;
            const sunAlpha = phase < 0.40 ? 1 : (phase < 0.48 ? 1 - (phase - 0.40) / 0.08 : (phase - 0.88) / 0.12);
            const sunX = centerX + Math.min(view.width * 0.28, 280) - sunArcT * 90;
            const sunY = view.y + Math.max(66, horizonY * (0.38 + Math.max(0, sunArcT - 0.4) * 0.75));
            g.fillStyle(0xfff3b0, 0.22 * sunAlpha);
            g.fillRect(sunX - 54, sunY - 54, 108, 108);
            g.fillStyle(0xffd166, sunAlpha);
            g.fillRect(sunX - 28, sunY - 28, 56, 56);
            g.fillStyle(0xfff8dc, sunAlpha);
            g.fillRect(sunX - 18, sunY - 18, 36, 36);
        }

        // 3. Layered pastel distant mountain ranges
        const hillY = horizonY + 4;
        const stepW = Math.max(110, view.width / 6);

        g.fillStyle(cols.hillFar, 0.72);
        for (let hx = view.x - stepW; hx < view.right + stepW; hx += stepW * 1.25)
        {
            const peakH = 46 + (Math.abs(Math.round(hx)) % 3) * 16;
            g.fillTriangle(hx, hillY, hx + stepW * 0.75, hillY - peakH, hx + stepW * 1.5, hillY);
        }

        g.fillStyle(cols.hillNear, 0.82);
        for (let hx = view.x - stepW * 0.5; hx < view.right + stepW; hx += stepW)
        {
            const peakH = 26 + (Math.abs(Math.round(hx * 3)) % 2) * 14;
            g.fillTriangle(hx, hillY, hx + stepW * 0.6, hillY - peakH, hx + stepW * 1.2, hillY);
        }

        // 4. Lush flanking 2.5D Green Valley Meadows below horizon!
        const meadowH = Math.ceil(view.bottom - horizonY + 8);
        const meadowBands = 9;
        const mbH = Math.ceil(meadowH / meadowBands);
        for (let i = 0; i < meadowBands; i++)
        {
            const isOdd = i % 2 === 0;
            const c = isOdd ? cols.meadowDark : cols.meadowLight;
            g.fillStyle(c, 1);
            g.fillRect(view.x, horizonY + i * mbH, view.width, mbH + 1);
        }

        // Shimmering distant winding river strip across valley
        g.fillStyle(cols.skyMid, 0.65);
        g.fillRect(view.x, horizonY + 26, view.width, 10);
        g.fillStyle(0xffffff, 0.25);
        g.fillRect(view.x, horizonY + 28, view.width, 3);
    }

    _updateNightAtmosphere (layout)
    {
        const { view, horizonY, centerX } = layout;
        const nf = this.getNightFactor();
        const phase = this.getDayPhase();

        // 1. Twinkling Stars
        this.starsGfx.clear();
        if (nf > 0.22)
        {
            const baseAlpha = Phaser.Math.Clamp((nf - 0.22) / 0.5, 0, 0.95);
            for (const s of this.stars)
            {
                const twinkle = 0.45 + 0.55 * Math.sin(this.animClock * 3.5 + s.phase);
                this.starsGfx.fillStyle(0xfff8dc, baseAlpha * twinkle);
                const sx = view.x + s.xFrac * view.width;
                const sy = view.y + 16 + s.yFrac * Math.max(60, horizonY - view.y - 44);
                this.starsGfx.fillRect(sx, sy, s.size, s.size);
            }
        }

        // 2. Crescent Moon arc during dusk/night
        if (phase >= 0.44 && phase <= 0.96)
        {
            const mT = (phase - 0.44) / 0.52;
            const moonAlpha = mT < 0.15 ? mT / 0.15 : (mT > 0.85 ? (1 - mT) / 0.15 : 1);
            const mx = centerX - Math.min(view.width * 0.26, 260) + mT * 140;
            const my = view.y + Math.max(68, horizonY * (0.55 - Math.sin(mT * Math.PI) * 0.24));
            this.moonSprite.setPosition(mx, my).setAlpha(moonAlpha).setVisible(true);
        }
        else
        {
            this.moonSprite.setVisible(false);
        }

        // 3. Glowing golden fireflies dancing over side meadows at night
        this.fireflyGfx.clear();
        if (nf > 0.42)
        {
            const fAlpha = Phaser.Math.Clamp((nf - 0.42) / 0.4, 0, 0.9);
            for (const f of this.fireflies)
            {
                const fx = centerX + f.side * (layout.roadHalfWidth * 0.95 + f.xBase * view.width * 0.45) + Math.sin(this.animClock * 1.8 + f.phase) * 18;
                const fy = horizonY + f.yFrac * (view.bottom - horizonY) + Math.cos(this.animClock * 2.2 + f.phase) * 12;
                const glow = 0.4 + 0.6 * Math.sin(this.animClock * 5 + f.phase);
                this.fireflyGfx.fillStyle(0xffd166, fAlpha * glow);
                this.fireflyGfx.fillRect(fx - 3, fy - 3, 6, 6);
            }
        }
    }

    _updateParallax (dt, layout)
    {
        const { view, centerX, roadHalfWidth } = layout;

        for (const p of this.props)
        {
            const bobY = p.bob ? Math.sin(this.animClock * 1.6 + p.phase) * 8 : 0;
            const halfW = (p.sprite.displayWidth || 64) * 0.5;

            if (p.upperCloud)
            {
                p.driftOffset += p.speed * dt;
                const span = view.width * 0.5 + 90;
                if (p.driftOffset > span) p.driftOffset = -span;
                if (p.driftOffset < -span) p.driftOffset = span;

                p.sprite.x = centerX + p.driftOffset;
                p.sprite.y = view.y + Math.max(54, layout.horizonY * (p.yFrac * 4.2)) + bobY;
                p.sprite.setAlpha(1 - this.getNightFactor() * 0.35);
                p.sprite.setVisible(true);
                continue;
            }

            const baseEdgeDist = roadHalfWidth * 1.18 + 46;
            const spreadRoom = Math.max(24, (view.width * 0.5 - roadHalfWidth) * 0.58);
            const xOff = p.side * (baseEdgeDist + spreadRoom * (0.4 + 0.35 * ((p.phase % 2) / 2)));

            p.sprite.x = centerX + xOff;
            p.sprite.y = view.y + view.height * p.yFrac + bobY;

            const clipsLeft = p.sprite.x - halfW < view.x + 6;
            const clipsRight = p.sprite.x + halfW > view.right - 6;
            const vis = !clipsLeft && !clipsRight;
            p.sprite.setVisible(vis);

            if (p.blades)
            {
                p.blades.setPosition(p.sprite.x, p.sprite.y - 18);
                p.blades.setVisible(vis);
                p.blades.angle += dt * 54;
            }
        }

        for (const uc of this.underClouds)
        {
            const proj = this.project(uc.side * 255, uc.dist, -28);
            const bob = Math.sin(this.animClock * 1.3 + uc.phase) * 4;
            uc.sprite.setPosition(proj.x, proj.y + bob);
            uc.sprite.setScale(proj.scale * 1.4);
            uc.sprite.setVisible(proj.visible);
            uc.sprite.setAlpha(0.82 - this.getNightFactor() * 0.3);
        }
    }

    _updateAmbientSky (dt, layout)
    {
        const { view, horizonY } = layout;
        const nf = this.getNightFactor();

        const ps = this.planeState;
        if (!ps.active)
        {
            ps.timer -= dt;
            if (ps.timer <= 0)
            {
                ps.active = true;
                ps.dir = Math.random() < 0.5 ? 1 : -1;
                ps.x = ps.dir > 0 ? view.x - 90 : view.right + 90;
                ps.y = view.y + Math.max(66, horizonY * 0.52);
                ps.speed = 128 + Math.random() * 35;
                ps.trailAccum = 0;
                this.planeSprite.setVisible(true);
            }
        }
        else
        {
            ps.x += ps.dir * ps.speed * dt;
            ps.trailAccum += dt;
            const planeFrame = Math.floor(this.animClock * 18) % 2;
            const pKey = `plane_${planeFrame}`;
            if (this.planeSprite.texture.key !== pKey) this.planeSprite.setTexture(pKey);
            this.planeSprite.setFlipX(ps.dir < 0);
            this.planeSprite.setPosition(ps.x, ps.y + Math.sin(this.animClock * 3) * 4);

            if (ps.trailAccum >= 0.085)
            {
                ps.trailAccum = 0;
                this.contrails.push({
                    x: ps.x - ps.dir * 52,
                    y: ps.y + Math.sin(this.animClock * 3) * 4,
                    life: 1.4
                });
            }

            if ((ps.dir > 0 && ps.x > view.right + 110) || (ps.dir < 0 && ps.x < view.x - 110))
            {
                ps.active = false;
                ps.timer = 7 + Math.random() * 5;
                this.planeSprite.setVisible(false);
            }
        }

        this.contrailGfx.clear();
        for (let i = this.contrails.length - 1; i >= 0; i--)
        {
            const c = this.contrails[i];
            c.life -= dt;
            if (c.life <= 0)
            {
                this.contrails.splice(i, 1);
                continue;
            }
            this.contrailGfx.fillStyle(0xffffff, Phaser.Math.Clamp(c.life * 0.5, 0, 0.68));
            this.contrailGfx.fillRect(c.x - 3, c.y - 3, 6, 6);
        }

        // Blinking navigation light on plane at night
        if (ps.active && nf > 0.35 && Math.floor(this.animClock * 5) % 2 === 0)
        {
            this.contrailGfx.fillStyle(0xff4d6d, 0.95);
            this.contrailGfx.fillRect(this.planeSprite.x + ps.dir * 42, this.planeSprite.y - 4, 5, 5);
        }

        // Birds glide happily in daytime & fade out softly at night
        const birdAlpha = Phaser.Math.Clamp(1 - nf * 1.3, 0, 1);
        for (const b of this.birds)
        {
            b.baseX += b.dir * b.speed * dt;
            if (b.dir > 0 && b.baseX > view.right + 60) b.baseX = view.x - 60;
            if (b.dir < 0 && b.baseX < view.x - 60) b.baseX = view.right + 60;

            const bf = Math.floor((this.animClock + b.flapOffset) * 7) % 2;
            const bKey = `bird_${bf}`;
            if (b.sprite.texture.key !== bKey) b.sprite.setTexture(bKey);
            b.sprite.setFlipX(b.dir < 0);

            const flapBob = Math.sin(this.animClock * 4 + b.flapOffset) * 5;
            b.sprite.setPosition(
                b.baseX,
                view.y + Math.max(48, horizonY * (b.yFrac * 3.8)) + b.yOff + flapBob
            );
            b.sprite.setAlpha(birdAlpha);
        }
    }

    _updateRoadsideAndMeadowProps (layout)
    {
        const { view } = layout;
        const nf = this.getNightFactor();
        const isNight = nf >= 0.42;

        this.lampGlowGfx.clear();

        // Near road verge props (street lamps, bollards, wildflowers)
        for (const slot of this.roadsideProps)
        {
            const totalCycle = slot.count * slot.spacing;
            const rawD = (slot.slot * slot.spacing - (this.scrollMeters % totalCycle) + totalCycle) % totalCycle;
            const d = rawD > HORIZON_DIST ? rawD - totalCycle : rawD;

            const vis = d < HORIZON_DIST - 2 && d >= -6;
            const alpha = d > HORIZON_DIST - 9
                ? Phaser.Math.Clamp((HORIZON_DIST - 2 - d) / 7, 0, 1)
                : 1;

            const pLeft = this.project(-225, d, 0);
            const pRight = this.project(225, d, 0);

            if (slot.leftIsLamp)
            {
                const k = isNight ? 'road_lamp_night' : 'road_lamp_day';
                if (slot.left.texture.key !== k) slot.left.setTexture(k);
                if (vis && isNight)
                {
                    this.lampGlowGfx.fillStyle(0xffd166, 0.25 * alpha * nf);
                    this.lampGlowGfx.fillCircle(pLeft.x, pLeft.y - 62 * pLeft.scale, 28 * pLeft.scale);
                }
            }

            if (slot.rightIsLamp)
            {
                const k = isNight ? 'road_lamp_night' : 'road_lamp_day';
                if (slot.right.texture.key !== k) slot.right.setTexture(k);
                if (vis && isNight)
                {
                    this.lampGlowGfx.fillStyle(0xffd166, 0.25 * alpha * nf);
                    this.lampGlowGfx.fillCircle(pRight.x, pRight.y - 62 * pRight.scale, 28 * pRight.scale);
                }
            }

            slot.left.setPosition(pLeft.x, pLeft.y).setScale(pLeft.scale * 1.1).setVisible(vis).setAlpha(alpha);
            slot.right.setPosition(pRight.x, pRight.y).setScale(pRight.scale * 1.1).setVisible(vis).setAlpha(alpha);
        }

        // Flanking Meadow Trees, Wildflowers & Sheep!
        for (const m of this.meadowProps)
        {
            const totalCycle = m.count * m.spacing;
            const rawD = (m.slot * m.spacing - (this.scrollMeters % totalCycle) + totalCycle) % totalCycle;
            const d = rawD > HORIZON_DIST ? rawD - totalCycle : rawD;

            const inDepth = d < HORIZON_DIST - 2 && d >= -6;
            const alpha = d > HORIZON_DIST - 9
                ? Phaser.Math.Clamp((HORIZON_DIST - 2 - d) / 7, 0, 1)
                : 1;

            const pL = this.project(m.leftOff, d, 0);
            const pR = this.project(m.rightOff, d, 0);

            const lVis = inDepth && pL.x > view.x - 16 && pL.x < view.right + 16;
            const rVis = inDepth && pR.x > view.x - 16 && pR.x < view.right + 16;

            m.left.setPosition(pL.x, pL.y).setScale(pL.scale * 1.25).setVisible(lVis).setAlpha(alpha);
            m.right.setPosition(pR.x, pR.y).setScale(pR.scale * 1.25).setVisible(rVis).setAlpha(alpha);
        }
    }

    _drawRoad (layout)
    {
        const g = this.roadGfx;
        const cols = this.currentPalette;
        const { view, centerX, horizonY, playerY, roadHalfWidth } = layout;

        g.clear();

        const scaleFromD = (d) => CAM_DEPTH / (CAM_DEPTH + Math.max(-9, d));
        const minScale = CAM_DEPTH / (CAM_DEPTH + HORIZON_DIST);
        const yFromScale = (s) => {
            const u = (s - minScale) / (1 - minScale);
            return horizonY + (playerY - horizonY) * u;
        };

        const farScale = scaleFromD(HORIZON_DIST);
        const nearScale = scaleFromD(-8);
        const farY = yFromScale(farScale);
        const nearY = Math.max(view.bottom + 8, yFromScale(nearScale));
        const farHalf = roadHalfWidth * farScale;
        const nearHalf = roadHalfWidth * nearScale;

        const farCurb = 14 * farScale;
        const nearCurb = 14 * nearScale;
        const farGrass = farHalf + farCurb * 1.6;
        const nearGrass = nearHalf + nearCurb * 1.6;

        // 2.5D Extruded Cliff Skirts
        const cliffFar = 28 * farScale;
        const cliffNear = 62 * nearScale;
        const cliffOutFar = 18 * farScale;
        const cliffOutNear = 32 * nearScale;

        g.fillStyle(cols.cliffShadow, 1);
        g.fillPoints([
            { x: centerX - farGrass, y: farY },
            { x: centerX - nearGrass, y: nearY },
            { x: centerX - nearGrass - cliffOutNear, y: nearY + cliffNear },
            { x: centerX - farGrass - cliffOutFar, y: farY + cliffFar }
        ], true);

        g.fillStyle(cols.cliffFront, 1);
        g.fillPoints([
            { x: centerX + farGrass, y: farY },
            { x: centerX + nearGrass, y: nearY },
            { x: centerX + nearGrass + cliffOutNear, y: nearY + cliffNear },
            { x: centerX + farGrass + cliffOutFar, y: farY + cliffFar }
        ], true);

        g.lineStyle(3, 0x2a1e2e, 0.78);
        g.beginPath();
        g.moveTo(centerX - farGrass - cliffOutFar, farY + cliffFar);
        g.lineTo(centerX - nearGrass - cliffOutNear, nearY + cliffNear);
        g.moveTo(centerX + farGrass + cliffOutFar, farY + cliffFar);
        g.lineTo(centerX + nearGrass + cliffOutNear, nearY + cliffNear);
        g.strokePath();

        // Grass verge trapezoid
        g.fillStyle(cols.grassTrim, 1);
        g.fillPoints([
            { x: centerX - farGrass, y: farY },
            { x: centerX + farGrass, y: farY },
            { x: centerX + nearGrass, y: nearY },
            { x: centerX - nearGrass, y: nearY }
        ], true);

        // Main road deck
        g.fillStyle(cols.roadTop, 1);
        g.fillPoints([
            { x: centerX - farHalf, y: farY },
            { x: centerX + farHalf, y: farY },
            { x: centerX + nearHalf, y: nearY },
            { x: centerX - nearHalf, y: nearY }
        ], true);

        // Realistic 3-lane tire tracks
        g.fillStyle(cols.roadLine, 0.28);
        for (const laneCenter of [-0.60, 0, 0.60])
        {
            const trFarW = 24 * farScale;
            const trNearW = 24 * nearScale;
            g.fillPoints([
                { x: centerX + farHalf * laneCenter - trFarW, y: farY },
                { x: centerX + farHalf * laneCenter + trFarW, y: farY },
                { x: centerX + nearHalf * laneCenter + trNearW, y: nearY },
                { x: centerX + nearHalf * laneCenter - trNearW, y: nearY }
            ], true);
        }

        // Scrolling curb blocks & pavement seams
        const segLen = 5;
        const offset = this.scrollMeters % segLen;

        for (let d = HORIZON_DIST; d >= -8; d -= segLen)
        {
            const dFar = Math.min(HORIZON_DIST, d - offset + segLen);
            const dNear = Math.max(-8, d - offset);
            if (dFar <= dNear) continue;

            const sf = scaleFromD(dFar);
            const sn = scaleFromD(dNear);
            const yf = yFromScale(sf);
            const yn = yFromScale(sn);
            if (yf > view.bottom + 20 || yn < view.y - 20) continue;

            const hf = roadHalfWidth * sf;
            const hn = roadHalfWidth * sn;
            const cwf = 14 * sf;
            const cwn = 14 * sn;
            const segIdx = Math.floor((this.scrollMeters + dFar) / segLen);
            const isAlt = ((segIdx % 2) + 2) % 2 === 0;

            g.fillStyle(isAlt ? cols.curbA : cols.curbB, 1);
            g.fillPoints([
                { x: centerX - hf - cwf, y: yf },
                { x: centerX - hf, y: yf },
                { x: centerX - hn, y: yn + 1 },
                { x: centerX - hn - cwn, y: yn + 1 }
            ], true);
            g.fillPoints([
                { x: centerX + hf, y: yf },
                { x: centerX + hf + cwf, y: yf },
                { x: centerX + hn + cwn, y: yn + 1 },
                { x: centerX + hn, y: yn + 1 }
            ], true);

            g.lineStyle(Math.max(1, 2 * sf), cols.roadLine, 0.35);
            g.lineBetween(centerX - hf, yf, centerX + hf, yf);

            if (isAlt)
            {
                g.fillStyle(0xffffff, 0.85);
                for (const laneMul of [-0.34, 0.34])
                {
                    const lf = hf * laneMul;
                    const ln = hn * laneMul;
                    const lwf = Math.max(2, 4 * sf);
                    const lwn = Math.max(2, 4 * sn);
                    g.fillPoints([
                        { x: centerX + lf - lwf, y: yf + 1 },
                        { x: centerX + lf + lwf, y: yf + 1 },
                        { x: centerX + ln + lwn, y: yn },
                        { x: centerX + ln - lwn, y: yn }
                    ], true);
                }
            }
        }

        g.lineStyle(3, 0x2a1e2e, 0.88);
        g.beginPath();
        g.moveTo(centerX - farGrass, farY);
        g.lineTo(centerX - nearGrass, nearY);
        g.moveTo(centerX + farGrass, farY);
        g.lineTo(centerX + nearGrass, nearY);
        g.strokePath();

        // Subtle misty horizon ribbon
        g.fillStyle(0xffffff, 0.55 - this.getNightFactor() * 0.3);
        g.fillRect(centerX - farGrass - 10, farY - 6, (farGrass + 10) * 2, 8);
    }

    destroy ()
    {
        this.skyGfx?.destroy();
        this.starsGfx?.destroy();
        this.moonSprite?.destroy();
        this.sceneryContainer?.destroy(true);
        this.contrailGfx?.destroy();
        this.lampGlowGfx?.destroy();
        this.roadGfx?.destroy();
        this.fireflyGfx?.destroy();
        this.planeSprite?.destroy();
        this.underClouds.forEach((u) => u.sprite?.destroy());
        this.roadsideProps.forEach((r) => {
            r.left?.destroy();
            r.right?.destroy();
        });
        this.meadowProps.forEach((m) => {
            m.left?.destroy();
            m.right?.destroy();
        });
        this.props = [];
        this.birds = [];
        this.underClouds = [];
        this.roadsideProps = [];
        this.meadowProps = [];
        this.contrails = [];
    }
}
