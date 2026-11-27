import Phaser from 'phaser';

export const SKINS = [
    {
        id: 'mochi',
        name: 'Mochi',
        cost: 0,
        furMain: '#F2A65A',
        furDark: '#C97B36',
        belly: '#FFF3DC',
        cheek: '#FF8FA3',
        scarf: '#FF5E6C',
        scooterMain: '#3FC1C9',
        scooterDark: '#268C94',
        scooterLight: '#7EE8EE'
    },
    {
        id: 'matcha',
        name: 'Matcha',
        cost: 40,
        furMain: '#A3D977',
        furDark: '#6CA843',
        belly: '#F4FFE6',
        cheek: '#FFB3C1',
        scarf: '#FF9F1C',
        scooterMain: '#F4D35E',
        scooterDark: '#C9A227',
        scooterLight: '#FFF099'
    },
    {
        id: 'boba',
        name: 'Boba',
        cost: 100,
        furMain: '#D4A373',
        furDark: '#9C6B43',
        belly: '#FFF6E8',
        cheek: '#FF9EBB',
        scarf: '#52B788',
        scooterMain: '#FF758F',
        scooterDark: '#C9425E',
        scooterLight: '#FFB3C1'
    },
    {
        id: 'astro',
        name: 'Astro',
        cost: 200,
        furMain: '#D8E2EC',
        furDark: '#9FB3C8',
        belly: '#FFFFFF',
        cheek: '#72EFDD',
        scarf: '#FFD166',
        scooterMain: '#3A86FF',
        scooterDark: '#1E5BB8',
        scooterLight: '#8ECAE6'
    }
];

export const PACKAGES = [
    {
        id: 'parcel',
        name: 'Express Parcel',
        heightPx: 30,
        widthPx: 46,
        weight: 1.0,
        swayFactor: 1.0,
        points: 20,
        rare: false
    },
    {
        id: 'cake',
        name: 'Berry Cake',
        heightPx: 32,
        widthPx: 44,
        weight: 1.05,
        swayFactor: 1.08,
        points: 30,
        rare: false
    },
    {
        id: 'kitty',
        name: 'Sleepy Kitty',
        heightPx: 32,
        widthPx: 46,
        weight: 0.95,
        swayFactor: 1.04,
        points: 35,
        rare: false
    },
    {
        id: 'boba',
        name: 'Jumbo Boba',
        heightPx: 34,
        widthPx: 40,
        weight: 1.0,
        swayFactor: 1.12,
        points: 40,
        rare: false
    },
    {
        id: 'fishbowl',
        name: 'Goldfish Cube',
        heightPx: 32,
        widthPx: 44,
        weight: 1.1,
        swayFactor: 1.16,
        points: 45,
        rare: false
    },
    {
        id: 'cactus',
        name: 'Bloom Cactus',
        heightPx: 34,
        widthPx: 42,
        weight: 1.05,
        swayFactor: 1.1,
        points: 50,
        rare: true
    },
    {
        id: 'chest',
        name: 'Toy Chest',
        heightPx: 32,
        widthPx: 48,
        weight: 1.15,
        swayFactor: 1.14,
        points: 60,
        rare: true
    }
];

export const MIMIC_PACKAGE = Object.freeze({
    id: 'mimic',
    name: 'Chompy Mimic',
    heightPx: 32,
    widthPx: 46,
    weight: 1.1,
    swayFactor: 1.2,
    points: 0,
    isTrap: true
});

/**
 * Smooth 5-keyframe continuous Day -> Sunset -> Twilight -> Starry Night -> Dawn cycle.
 */
export const DAY_NIGHT_KEYFRAMES = [
    {
        t: 0.00,
        name: 'Morning',
        skyTop: 0x4ea8de,
        skyMid: 0x87d4f5,
        skyBot: 0xdff6ff,
        meadowLight: 0x8be072,
        meadowDark: 0x6ac458,
        hillFar: 0x8ecae6,
        hillNear: 0x5ec272,
        roadTop: 0xf7efe2,
        roadLine: 0xe2d0b9,
        curbA: 0xff6f61,
        curbB: 0xfff8eb,
        cliffFront: 0xc2855c,
        cliffShadow: 0x99603d,
        grassTrim: 0x6ecb63,
        nightFactor: 0.0
    },
    {
        t: 0.26,
        name: 'Sunset',
        skyTop: 0xe76f51,
        skyMid: 0xf4a261,
        skyBot: 0xffdf9e,
        meadowLight: 0x8eb84e,
        meadowDark: 0x6d9938,
        hillFar: 0xb5838d,
        hillNear: 0x6b8e4e,
        roadTop: 0xf9e8d2,
        roadLine: 0xdeb992,
        curbA: 0xe63946,
        curbB: 0xfff3d9,
        cliffFront: 0xb36a46,
        cliffShadow: 0x85492c,
        grassTrim: 0x84b545,
        nightFactor: 0.15
    },
    {
        t: 0.46,
        name: 'Twilight',
        skyTop: 0x2b2d6e,
        skyMid: 0x6d4c8c,
        skyBot: 0xe08d9d,
        meadowLight: 0x3b6e66,
        meadowDark: 0x2b5452,
        hillFar: 0x453c75,
        hillNear: 0x32525c,
        roadTop: 0xd8cddb,
        roadLine: 0xb2a1ba,
        curbA: 0xf72585,
        curbB: 0xf8edeb,
        cliffFront: 0x7b5670,
        cliffShadow: 0x56394f,
        grassTrim: 0x3f8272,
        nightFactor: 0.55
    },
    {
        t: 0.68,
        name: 'Starry Night',
        skyTop: 0x0f1738,
        skyMid: 0x1b2957,
        skyBot: 0x2f437a,
        meadowLight: 0x234e4d,
        meadowDark: 0x183a3d,
        hillFar: 0x22305e,
        hillNear: 0x1c3f49,
        roadTop: 0xb8bdd1,
        roadLine: 0x8e95b0,
        curbA: 0xff6b8b,
        curbB: 0xdce3f5,
        cliffFront: 0x5a4c6e,
        cliffShadow: 0x3c314f,
        grassTrim: 0x2c6b66,
        nightFactor: 1.0
    },
    {
        t: 0.88,
        name: 'Rosy Dawn',
        skyTop: 0x5b6eb8,
        skyMid: 0xf29cb8,
        skyBot: 0xffe6ba,
        meadowLight: 0x7bc96f,
        meadowDark: 0x5da858,
        hillFar: 0x8d95cc,
        hillNear: 0x5ca874,
        roadTop: 0xf6ece8,
        roadLine: 0xdcc7c1,
        curbA: 0xff758f,
        curbB: 0xfff8f0,
        cliffFront: 0xb87e65,
        cliffShadow: 0x8f5b46,
        grassTrim: 0x68c468,
        nightFactor: 0.2
    }
];

function lerpIntColor (c1, c2, t)
{
    if (t <= 0) return c1;
    if (t >= 1) return c2;
    const col1 = Phaser.Display.Color.IntegerToColor(c1);
    const col2 = Phaser.Display.Color.IntegerToColor(c2);
    const mixed = Phaser.Display.Color.Interpolate.ColorWithColor(col1, col2, 100, Math.round(t * 100));
    return Phaser.Display.Color.GetColor(mixed.r, mixed.g, mixed.b);
}

/**
 * Continuously interpolates day-night palette at phase01 in [0, 1).
 */
export function sampleDayNightPalette (phase01)
{
    const p = ((phase01 % 1) + 1) % 1;
    const frames = DAY_NIGHT_KEYFRAMES;

    let idxA = frames.length - 1;
    let idxB = 0;
    for (let i = 0; i < frames.length - 1; i++)
    {
        if (p >= frames[i].t && p < frames[i + 1].t)
        {
            idxA = i;
            idxB = i + 1;
            break;
        }
    }

    const a = frames[idxA];
    const b = frames[idxB];
    const span = idxB === 0 ? (1.0 - a.t) + b.t : (b.t - a.t);
    const localT = span > 0 ? Phaser.Math.Clamp((p - a.t) / span, 0, 1) : 0;

    return {
        skyTop: lerpIntColor(a.skyTop, b.skyTop, localT),
        skyMid: lerpIntColor(a.skyMid, b.skyMid, localT),
        skyBot: lerpIntColor(a.skyBot, b.skyBot, localT),
        meadowLight: lerpIntColor(a.meadowLight, b.meadowLight, localT),
        meadowDark: lerpIntColor(a.meadowDark, b.meadowDark, localT),
        hillFar: lerpIntColor(a.hillFar, b.hillFar, localT),
        hillNear: lerpIntColor(a.hillNear, b.hillNear, localT),
        roadTop: lerpIntColor(a.roadTop, b.roadTop, localT),
        roadLine: lerpIntColor(a.roadLine, b.roadLine, localT),
        curbA: lerpIntColor(a.curbA, b.curbA, localT),
        curbB: lerpIntColor(a.curbB, b.curbB, localT),
        cliffFront: lerpIntColor(a.cliffFront, b.cliffFront, localT),
        cliffShadow: lerpIntColor(a.cliffShadow, b.cliffShadow, localT),
        grassTrim: lerpIntColor(a.grassTrim, b.grassTrim, localT),
        nightFactor: Phaser.Math.Linear(a.nightFactor, b.nightFactor, localT)
    };
}

export const DEFAULT_SAVE = Object.freeze({
    highScore: 0,
    bestStack: 3,
    coins: 0,
    unlockedSkins: ['mochi'],
    activeSkin: 'mochi'
});

export function getSkinById (skinId)
{
    return SKINS.find((s) => s.id === skinId) || SKINS[0];
}

export function getPackageById (pkgId)
{
    if (pkgId === 'mimic') return MIMIC_PACKAGE;
    return PACKAGES.find((p) => p.id === pkgId) || PACKAGES[0];
}

export function sanitizeSaveData (raw)
{
    const safe = {
        highScore: DEFAULT_SAVE.highScore,
        bestStack: DEFAULT_SAVE.bestStack,
        coins: DEFAULT_SAVE.coins,
        unlockedSkins: [ ...DEFAULT_SAVE.unlockedSkins ],
        activeSkin: DEFAULT_SAVE.activeSkin
    };

    if (!raw || typeof raw !== 'object')
    {
        return safe;
    }

    const validSkinIds = new Set(SKINS.map((s) => s.id));

    if (Number.isFinite(raw.highScore) && raw.highScore >= 0)
    {
        safe.highScore = Math.floor(raw.highScore);
    }

    if (Number.isFinite(raw.bestStack) && raw.bestStack >= 1)
    {
        safe.bestStack = Math.min(20, Math.floor(raw.bestStack));
    }

    if (Number.isFinite(raw.coins) && raw.coins >= 0)
    {
        safe.coins = Math.floor(raw.coins);
    }

    if (Array.isArray(raw.unlockedSkins))
    {
        const filtered = raw.unlockedSkins.filter((id) => validSkinIds.has(id));
        if (!filtered.includes('mochi'))
        {
            filtered.unshift('mochi');
        }
        safe.unlockedSkins = Array.from(new Set(filtered));
    }

    if (typeof raw.activeSkin === 'string' && safe.unlockedSkins.includes(raw.activeSkin))
    {
        safe.activeSkin = raw.activeSkin;
    }

    return safe;
}
