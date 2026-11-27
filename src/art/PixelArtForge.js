import Phaser from 'phaser';
import { SKINS } from '../data/GameData';

const OUTLINE = '#2A1E2E';

/**
 * Generates crisp 2.5D kawaii pixel-art textures onto offscreen canvases and registers
 * them with NEAREST filtering so zero external image files are needed.
 */
export const PixelArtForge = {

    generateAll (scene, onProgress)
    {
        const tasks = [];

        // 4 Kawaii Hamster skins x 4 expressive moods x 2 wheel frames
        const moods = ['happy', 'focus', 'panic', 'star'];
        for (const skin of SKINS)
        {
            for (const mood of moods)
            {
                for (let f = 0; f < 2; f++)
                {
                    tasks.push(() => {
                        const key = `hamster_${skin.id}_${mood}_${f}`;
                        if (!scene.textures.exists(key))
                        {
                            this._createHamsterTexture(scene, key, skin, mood, f);
                        }
                    });
                }
            }
        }

        // 7 Ultra-cute 2.5D Packages x 2 frames + Panic Kitty reaction!
        const pkgIds = ['parcel', 'cake', 'kitty', 'boba', 'fishbowl', 'cactus', 'chest'];
        for (const id of pkgIds)
        {
            for (let f = 0; f < 2; f++)
            {
                tasks.push(() => {
                    const key = `pkg_${id}_${f}`;
                    if (!scene.textures.exists(key))
                    {
                        this._createPackageTexture(scene, key, id, f);
                    }
                });
            }
        }
        tasks.push(() => {
            if (!scene.textures.exists('pkg_kitty_panic'))
            {
                this._createPackageTexture(scene, 'pkg_kitty_panic', 'kitty', 2);
            }
        });
        tasks.push(() => this._createMimicPackageTexture(scene, 'pkg_mimic_0', 0));
        tasks.push(() => this._createMimicPackageTexture(scene, 'pkg_mimic_1', 1));
        tasks.push(() => this._createMimicPackageTexture(scene, 'pkg_mimic_chomp', 2));

        // Obstacles, Pickups & Traps
        tasks.push(() => this._createBumpTexture(scene, 'obs_bump'));
        tasks.push(() => this._createPuddleTexture(scene, 'obs_puddle'));
        tasks.push(() => this._createConeTexture(scene, 'obs_cone'));
        tasks.push(() => this._createBananaTexture(scene, 'obs_banana'));
        tasks.push(() => this._createBarrierTexture(scene, 'obs_barrier'));
        tasks.push(() => this._createDuckTexture(scene, 'obs_duck_0', 0));
        tasks.push(() => this._createDuckTexture(scene, 'obs_duck_1', 1));
        tasks.push(() => this._createWindTexture(scene, 'obs_wind_0', 0));
        tasks.push(() => this._createWindTexture(scene, 'obs_wind_1', 1));

        for (let f = 0; f < 4; f++)
        {
            tasks.push(() => this._createCoinTexture(scene, `pickup_coin_${f}`, f));
        }

        tasks.push(() => this._createHoneyTexture(scene, 'pickup_honey'));
        tasks.push(() => this._createMysteryParcelTexture(scene, 'pickup_parcel'));
        tasks.push(() => this._createMimicPickupTexture(scene, 'pickup_mimic_0', 0));
        tasks.push(() => this._createMimicPickupTexture(scene, 'pickup_mimic_1', 1));

        // Rich Living World Scenery, Day-Night Celestial & Nature Props
        tasks.push(() => this._createCloudTexture(scene, 'cloud_big', 30, 15, 3));
        tasks.push(() => this._createCloudTexture(scene, 'cloud_small', 20, 11, 3));
        tasks.push(() => this._createMoonTexture(scene, 'pixel_moon'));
        tasks.push(() => this._createWindmillIslandTexture(scene, 'island_windmill'));
        tasks.push(() => this._createWindmillBladesTexture(scene, 'windmill_blades'));
        tasks.push(() => this._createBalloonTexture(scene, 'balloon_pixel'));
        tasks.push(() => this._createPlaneTexture(scene, 'plane_0', 0));
        tasks.push(() => this._createPlaneTexture(scene, 'plane_1', 1));
        tasks.push(() => this._createBirdTexture(scene, 'bird_0', 0));
        tasks.push(() => this._createBirdTexture(scene, 'bird_1', 1));
        tasks.push(() => this._createRoadPostTexture(scene, 'road_post'));
        tasks.push(() => this._createRoadFlowerTexture(scene, 'road_flower'));
        tasks.push(() => this._createRoadLampTexture(scene, 'road_lamp_day', false));
        tasks.push(() => this._createRoadLampTexture(scene, 'road_lamp_night', true));
        tasks.push(() => this._createTreePineTexture(scene, 'tree_pine'));
        tasks.push(() => this._createTreeBlossomTexture(scene, 'tree_blossom'));
        tasks.push(() => this._createSheepTexture(scene, 'meadow_sheep'));
        tasks.push(() => this._createUnderCloudTexture(scene, 'cloud_puff_under'));
        tasks.push(() => this._createShadowTexture(scene, 'shadow_oval'));
        tasks.push(() => this._createParticleTexture(scene, 'px_particle'));

        // UI Pixel Icons
        tasks.push(() => this._createIconAudio(scene, 'icon_audio_on', true));
        tasks.push(() => this._createIconAudio(scene, 'icon_audio_off', false));
        tasks.push(() => this._createIconPause(scene, 'icon_pause'));
        tasks.push(() => this._createIconCoin(scene, 'icon_coin'));
        tasks.push(() => this._createIconCrown(scene, 'icon_crown'));
        tasks.push(() => this._createIconFlip(scene, 'icon_flip'));
        tasks.push(() => this._createIconLock(scene, 'icon_lock'));
        tasks.push(() => this._createHandSwipe(scene, 'hand_swipe'));

        const total = tasks.length;
        for (let i = 0; i < total; i++)
        {
            tasks[i]();
            if (onProgress)
            {
                onProgress((i + 1) / total);
            }
        }
    },

    _makeCanvas (scene, key, gridW, gridH, scale, drawFn)
    {
        if (scene.textures.exists(key))
        {
            return;
        }

        const tex = scene.textures.createCanvas(key, gridW * scale, gridH * scale);
        const ctx = tex.context;
        ctx.imageSmoothingEnabled = false;

        const px = (x, y, color, w = 1, h = 1) => {
            if (!color) return;
            ctx.fillStyle = color;
            ctx.fillRect(Math.floor(x) * scale, Math.floor(y) * scale, Math.ceil(w) * scale, Math.ceil(h) * scale);
        };

        const box = (x, y, w, h, color, borderColor = null) => {
            if (borderColor)
            {
                ctx.fillStyle = borderColor;
                ctx.fillRect(x * scale, y * scale, w * scale, h * scale);
                if (w > 2 && h > 2)
                {
                    ctx.fillStyle = color;
                    ctx.fillRect((x + 1) * scale, (y + 1) * scale, (w - 2) * scale, (h - 2) * scale);
                }
            }
            else
            {
                ctx.fillStyle = color;
                ctx.fillRect(x * scale, y * scale, w * scale, h * scale);
            }
        };

        drawFn({ px, box, ctx, w: gridW, h: gridH, scale });

        tex.refresh();
        tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    },

    _createHamsterTexture (scene, key, skin, mood, frame)
    {
        // 30 x 32 logical pixels @ 3x => 90 x 96 ultra-cute kawaii hamster courier
        this._makeCanvas(scene, key, 30, 32, 3, ({ px, box }) => {
            // Fluttering scarf tail waving behind scooter
            const scarfY = frame === 0 ? 18 : 17;
            box(2, scarfY, 6, 4, skin.scarf, OUTLINE);
            px(3, scarfY + 1, '#FFFFFF', 2, 1);

            // Round fluffy ears with pink inner shell
            box(6, 5, 5, 5, skin.furMain, OUTLINE);
            px(7, 6, skin.cheek, 3, 3);
            box(19, 5, 5, 5, skin.furMain, OUTLINE);
            px(20, 6, skin.cheek, 3, 3);

            // Plump chubby kawaii hamster head + soft cheek puffs
            box(6, 7, 18, 13, skin.furMain, OUTLINE);
            box(5, 11, 20, 7, skin.furMain, OUTLINE);
            // Soft forehead & cream face markings
            px(9, 8, skin.belly, 12, 2);
            px(7, 11, skin.belly, 16, 7);
            // Cute little top fur tuft
            px(13, 6, skin.furMain, 4, 2);
            px(14, 7, '#FFFFFF', 2, 1);
            // 2.5D side shadow
            px(23, 10, skin.furDark, 1, 8);
            px(7, 18, skin.furDark, 16, 1);

            // Bright rosy blush cheeks
            px(7, 14, skin.cheek, 3, 2);
            px(20, 14, skin.cheek, 3, 2);
            px(8, 14, '#FFFFFF', 1, 1);
            px(21, 14, '#FFFFFF', 1, 1);

            // Expressive kawaii eyes & mouth!
            if (mood === 'happy')
            {
                // Big sparkling anime eyes (3x3) with double highlights
                px(9, 10, OUTLINE, 3, 4);
                px(9, 10, '#FFFFFF', 1, 1);
                px(11, 12, '#FFFFFF', 1, 1);
                px(18, 10, OUTLINE, 3, 4);
                px(18, 10, '#FFFFFF', 1, 1);
                px(20, 12, '#FFFFFF', 1, 1);
                // Tiny button nose & ":3" happy smile
                px(14, 13, skin.cheek, 2, 1);
                px(12, 15, OUTLINE, 2, 1);
                px(14, 14, OUTLINE, 2, 1);
                px(16, 15, OUTLINE, 2, 1);
            }
            else if (mood === 'focus')
            {
                // Cute determined angled eyebrows + tiny pink tongue!
                px(9, 9, OUTLINE, 3, 1);
                px(18, 9, OUTLINE, 3, 1);
                px(9, 10, OUTLINE, 3, 3);
                px(9, 10, '#FFFFFF', 1, 1);
                px(18, 10, OUTLINE, 3, 3);
                px(18, 10, '#FFFFFF', 1, 1);
                px(14, 13, skin.cheek, 2, 1);
                px(12, 15, OUTLINE, 6, 1);
                px(14, 16, '#FF6B8B', 3, 2);
            }
            else if (mood === 'panic')
            {
                // Hilarious huge startled O_O eyes + sweat drop!
                box(8, 9, 5, 5, '#FFFFFF', OUTLINE);
                px(10, 11, OUTLINE, 2, 2);
                box(17, 9, 5, 5, '#FFFFFF', OUTLINE);
                px(19, 11, OUTLINE, 2, 2);
                px(14, 14, skin.cheek, 2, 1);
                box(13, 15, 4, 3, '#FF6B8B', OUTLINE);
                // Animated sweat droplet
                px(25, 7 + frame * 2, '#72EFDD', 2, 3);
                px(25, 7 + frame * 2, '#FFFFFF', 1, 1);
            }
            else
            {
                // Joyful golden star eyes!
                px(10, 9, '#FFD166', 2, 5);
                px(8, 11, '#FFD166', 5, 2);
                px(10, 11, '#FFFFFF', 1, 1);
                px(18, 9, '#FFD166', 2, 5);
                px(17, 11, '#FFD166', 5, 2);
                px(19, 11, '#FFFFFF', 1, 1);
                px(14, 13, skin.cheek, 2, 1);
                box(12, 15, 6, 3, '#FF6B8B', OUTLINE);
                px(13, 15, '#FFFFFF', 4, 1);
            }

            // Cozy scarf collar
            box(7, 19, 16, 3, skin.scarf, OUTLINE);
            px(8, 20, '#FFFFFF', 3, 1);

            // Handlebar & golden little bell + paws
            px(5, 21, '#9FB3C8', 20, 2);
            px(7, 20, '#FFD166', 2, 2);
            box(7, 21, 4, 3, skin.belly, OUTLINE);
            box(19, 21, 4, 3, skin.belly, OUTLINE);

            // 2.5D Vespa-style pixel scooter body (rounded front shield, trim & headlight)
            box(5, 22, 20, 6, skin.scooterMain, OUTLINE);
            px(7, 23, skin.scooterLight, 16, 2);
            px(6, 26, skin.scooterDark, 18, 1);
            // Bright headlight + cute license tag
            box(13, 22, 4, 3, '#FFF3B0', OUTLINE);
            px(14, 23, '#FFFFFF', 2, 1);
            px(9, 24, '#FFFFFF', 2, 2);
            px(19, 24, '#FFFFFF', 2, 2);

            // Chunky pixel tires with spinning rim animation
            box(7, 27, 6, 5, '#3D314A', OUTLINE);
            box(17, 27, 6, 5, '#3D314A', OUTLINE);
            const hub = frame === 0 ? '#E2ECE9' : '#8D99AE';
            px(9, 29, hub, 2, 1);
            px(19, 29, hub, 2, 1);
            px(8 + frame, 28, '#6E5A7D', 1, 1);
            px(18 + frame, 28, '#6E5A7D', 1, 1);
        });
    },

    _createPackageTexture (scene, key, id, frame)
    {
        // 24 x 20 logical pixels @ 3x => 72 x 60 detailed 2.5D kawaii blocks!
        this._makeCanvas(scene, key, 24, 20, 3, ({ px, box }) => {
            if (id === 'parcel')
            {
                box(2, 3, 20, 16, '#D99B66', OUTLINE);
                // Top 2.5D lid face + seam
                px(3, 4, '#F8D49D', 18, 5);
                px(3, 9, '#B87844', 18, 1);
                px(19, 5, '#B87844', 2, 13);
                // Glossy ribbon + bow
                px(11, 4, '#FF5E6C', 2, 14);
                px(3, 12, '#FF5E6C', 18, 2);
                box(8, 1, 8, 4, '#FFD166', OUTLINE);
                px(10 + frame, 2, '#FFFFFF', 2, 1);
                // Cute heart stamp sticker
                px(5, 11, '#FFF8EB', 4, 4);
                px(6, 12, '#FF5E6C', 2, 2);
            }
            else if (id === 'cake')
            {
                // Gold cake stand plate
                box(2, 16, 20, 3, '#E2ECE9', OUTLINE);
                // Fluffy sponge + pink frosting top face
                box(3, 7, 18, 10, '#FFF8E8', OUTLINE);
                px(4, 8, '#FF8FA3', 16, 4);
                px(4, 12, '#FF5C8A', 3, 2);
                px(9, 12, '#FF5C8A', 2, 3);
                px(14, 12, '#FF5C8A', 3, 2);
                px(18, 12, '#FF5C8A', 2, 3);
                // Rainbow sprinkles + strawberries
                px(6, 9, '#FFD166', 1, 1);
                px(15, 10, '#72EFDD', 1, 1);
                box(5, 4, 3, 3, '#E63946', OUTLINE);
                box(16, 4, 3, 3, '#E63946', OUTLINE);
                // Glowing birthday candle
                box(11, 2, 2, 6, '#72EFDD', OUTLINE);
                px(11, frame === 0 ? 0 : 1, '#FFD166', 2, 2);
                px(11, 1, '#FF6B35', 1, 1);
            }
            else if (id === 'kitty')
            {
                // Cozy parcel tray for kitty
                box(2, 9, 20, 10, '#F4A261', OUTLINE);
                px(3, 10, '#FBD1A2', 18, 3);
                px(19, 11, '#D97B3E', 2, 7);
                // Cute pink ribbon front
                px(11, 11, '#FF758F', 2, 7);
                px(3, 14, '#FF758F', 18, 2);

                // Adorable curled cat tail peeking on right
                const tailUp = frame === 1 ? -1 : 0;
                box(20, 8 + tailUp, 3, 5, '#FFFDF7', OUTLINE);
                px(21, 9 + tailUp, '#F4A261', 1, 2);

                // Plump chubby kawaii kitten head!
                box(5, 3, 14, 9, '#FFFDF7', OUTLINE);
                // Fluffy triangular cat ears with pink inside
                box(5, 0, 4, 4, '#3D314A', OUTLINE);
                px(6, 2, '#FF8FA3', 2, 2);
                box(15, 0, 4, 4, '#E76F51', OUTLINE);
                px(16, 2, '#FF8FA3', 2, 2);
                // Cute forehead tabby stripes
                px(11, 4, '#F4A261', 2, 2);

                // Rosy kitty blush cheeks
                px(6, 8, '#FF8FA3', 2, 2);
                px(16, 8, '#FF8FA3', 2, 2);

                if (frame === 2)
                {
                    // PANIC KITTY (O_O wide startled eyes + sweat drop when wobbling!)
                    box(7, 5, 4, 4, '#FFFFFF', OUTLINE);
                    px(9, 7, OUTLINE, 2, 2);
                    box(13, 5, 4, 4, '#FFFFFF', OUTLINE);
                    px(14, 7, OUTLINE, 2, 2);
                    px(11, 9, '#FF5C8A', 2, 2);
                    px(20, 2, '#72EFDD', 2, 3);
                }
                else if (frame === 0)
                {
                    // Cozy happy ^ ^ squinting eyes + little pink heart!
                    px(7, 7, OUTLINE, 3, 1);
                    px(8, 6, OUTLINE, 1, 1);
                    px(14, 7, OUTLINE, 3, 1);
                    px(15, 6, OUTLINE, 1, 1);
                    // ":3" cute muzzle
                    px(11, 8, '#FF8FA3', 2, 1);
                    px(10, 9, OUTLINE, 1, 1);
                    px(13, 9, OUTLINE, 1, 1);
                    // Tiny floating pixel heart
                    px(1, 2, '#FF5E6C', 1, 1);
                    px(3, 2, '#FF5E6C', 1, 1);
                    px(1, 3, '#FF5E6C', 3, 1);
                    px(2, 4, '#FF5E6C', 1, 1);
                }
                else
                {
                    // Big sparkling round kawaii kitty eyes!
                    px(8, 6, OUTLINE, 2, 3);
                    px(8, 6, '#FFFFFF', 1, 1);
                    px(14, 6, OUTLINE, 2, 3);
                    px(14, 6, '#FFFFFF', 1, 1);
                    px(11, 8, '#FF8FA3', 2, 1);
                    px(10, 9, OUTLINE, 1, 1);
                    px(13, 9, OUTLINE, 1, 1);
                }

                // Little white paws gripping the box rim
                box(7, 11, 3, 2, '#FFFDF7', OUTLINE);
                box(14, 11, 3, 2, '#FFFDF7', OUTLINE);
            }
            else if (id === 'boba')
            {
                // Jumbo Kawaii Boba Milk Tea Cup
                box(11, 0, 3, 5, '#FF5E7E', OUTLINE);
                box(5, 4, 14, 15, '#FCE5CD', OUTLINE);
                px(6, 5, '#FFFDF9', 12, 3);
                // Pastel dome lid
                box(4, 4, 16, 3, '#4ECDC4', OUTLINE);
                px(5, 5, '#A8F5EE', 14, 1);
                // Kawaii smiling face on cup!
                px(8, 9, OUTLINE, 2, 2);
                px(14, 9, OUTLINE, 2, 2);
                px(7, 11, '#FF8FA3', 2, 1);
                px(15, 11, '#FF8FA3', 2, 1);
                px(11, 11, OUTLINE, 2, 1);
                // Shiny tapioca pearls
                const s = frame;
                px(7, 15, OUTLINE, 2, 2);
                px(11, 14 + s, OUTLINE, 2, 2);
                px(15, 15, OUTLINE, 2, 2);
                px(7, 15, '#FFFFFF', 1, 1);
            }
            else if (id === 'fishbowl')
            {
                box(2, 3, 20, 16, '#A8E6FF', OUTLINE);
                px(3, 4, '#E8FAFF', 18, 3);
                px(3, 7, '#4EA8DE', 18, 11);
                px(19, 7, '#2D7FB8', 2, 11);
                // Waving kelp & bubbles
                px(4, 11, '#52B788', 2, 7);
                px(17, 12, '#52B788', 2, 6);
                px(6, 7 - frame, '#FFFFFF', 1, 1);
                px(15, 9 + frame, '#FFFFFF', 1, 1);
                // Smiling orange goldfish
                const fx = frame === 0 ? 8 : 11;
                box(fx, 10, 6, 4, '#FF7B00', OUTLINE);
                px(fx + 1, 11, '#FFD166', 2, 2);
                px(fx + 4, 11, OUTLINE, 1, 1);
                // Glass specular shine
                px(4, 5, '#FFFFFF', 4, 1);
                px(4, 6, '#FFFFFF', 1, 4);
            }
            else if (id === 'cactus')
            {
                box(5, 11, 14, 8, '#E07A5F', OUTLINE);
                box(4, 10, 16, 3, '#F29479', OUTLINE);
                px(17, 13, '#B8543B', 1, 5);
                // Smiling kawaii cactus
                box(8, 3, 8, 8, '#52B788', OUTLINE);
                box(5, 5, 3, 4, '#52B788', OUTLINE);
                box(16, 4, 3, 4, '#52B788', OUTLINE);
                px(9, 4, '#95D5B2', 3, 5);
                px(10, 7, OUTLINE, 1, 2);
                px(13, 7, OUTLINE, 1, 2);
                px(9, 9, '#FF8FA3', 1, 1);
                px(14, 9, '#FF8FA3', 1, 1);
                // Blossom flower
                box(9, frame === 0 ? 0 : 1, 6, 3, '#FF758F', OUTLINE);
                px(11, frame === 0 ? 1 : 2, '#FFD166', 2, 1);
            }
            else
            {
                box(2, 4, 20, 15, '#B5651D', OUTLINE);
                px(3, 5, '#DDA15E', 18, 5);
                px(19, 6, '#8B4513', 2, 12);
                px(2, 9, '#FFD166', 20, 2);
                box(10, 8, 4, 5, '#FFD166', OUTLINE);
                px(11, 9, '#FFF3B0', 2, 3);
                px(4 + frame * 12, 6, '#72EFDD', 2, 2);
            }
        });
    },

    _createBumpTexture (scene, key)
    {
        this._makeCanvas(scene, key, 32, 12, 3, ({ px, box }) => {
            box(1, 7, 30, 4, '#C96A29', OUTLINE);
            box(2, 2, 28, 6, '#FFD166', OUTLINE);
            px(4, 3, '#FFF3B0', 24, 2);
            for (let sx = 4; sx < 26; sx += 6)
            {
                px(sx, 3, '#FF5E6C', 3, 4);
            }
            px(3, 8, '#FF9F1C', 26, 2);
        });
    },

    _createPuddleTexture (scene, key)
    {
        this._makeCanvas(scene, key, 24, 12, 3, ({ px }) => {
            px(5, 2, '#2B8CBE', 14, 8);
            px(2, 4, '#2B8CBE', 20, 4);
            px(5, 3, '#5CE1E6', 14, 6);
            px(3, 5, '#5CE1E6', 18, 2);
            px(7, 4, '#BDF7FF', 8, 3);
            px(6, 4, '#FFFFFF', 4, 1);
            px(14, 7, '#FFFFFF', 3, 1);
        });
    },

    _createConeTexture (scene, key)
    {
        this._makeCanvas(scene, key, 16, 18, 3, ({ px, box }) => {
            box(1, 13, 14, 4, '#E76F51', OUTLINE);
            px(2, 14, '#FF8C69', 12, 1);
            box(3, 9, 10, 5, '#FF6B35', OUTLINE);
            box(4, 5, 8, 5, '#FFFFFF', OUTLINE);
            box(5, 1, 6, 5, '#FF6B35', OUTLINE);
            px(6, 2, '#FFA987', 2, 3);
            px(5, 6, '#E2ECE9', 2, 3);
            px(10, 10, '#C94A22', 2, 3);
        });
    },

    _createDuckTexture (scene, key, frame)
    {
        this._makeCanvas(scene, key, 18, 16, 3, ({ px, box }) => {
            const bob = frame === 0 ? 0 : 1;
            px(5, 13, '#FF7B00', 3, 2);
            px(10, 13 - bob, '#FF7B00', 3, 2);
            box(2, 7, 13, 7, '#FFD166', OUTLINE);
            px(3, 8, '#FFF3B0', 9, 2);
            box(5, 8 - frame, 6, 4, '#F4A261', OUTLINE);
            box(8, 2, 7, 6, '#FFD166', OUTLINE);
            px(9, 3, '#FFF3B0', 4, 2);
            px(12, 4, OUTLINE, 1, 2);
            px(10, 5, '#FF8FA3', 2, 1);
            box(14, 5, 3, 2, '#FF7B00', OUTLINE);
        });
    },

    _createWindTexture (scene, key, frame)
    {
        this._makeCanvas(scene, key, 22, 18, 3, ({ px, box }) => {
            box(4, 3, 14, 12, '#FFFFFF', OUTLINE);
            box(2, 6, 18, 8, '#FFFFFF', OUTLINE);
            px(3, 12, '#B8D8EB', 16, 2);
            px(5, 8, '#FF8FA3', 3, 2);
            px(14, 8, '#FF8FA3', 3, 2);
            px(7, 6, OUTLINE, 2, 2);
            px(13, 6, OUTLINE, 2, 2);
            box(10, 9, 3, 3, '#72EFDD', OUTLINE);
            px(19, 6 + frame * 2, '#A8F5EE', 2, 2);
            px(19, 11 - frame * 2, '#FFFFFF', 2, 2);
        });
    },

    _createCoinTexture (scene, key, frame)
    {
        this._makeCanvas(scene, key, 12, 12, 3, ({ px, box }) => {
            if (frame === 0)
            {
                box(2, 1, 8, 10, '#FFD166', OUTLINE);
                box(1, 2, 10, 8, '#FFD166', OUTLINE);
                px(3, 3, '#FFF3B0', 6, 6);
                px(5, 4, '#E09F1F', 2, 4);
            }
            else if (frame === 1 || frame === 3)
            {
                box(3, 1, 6, 10, '#FFD166', OUTLINE);
                px(4, 2, '#FFF3B0', 4, 8);
                px(5, 4, '#E09F1F', 2, 4);
            }
            else
            {
                box(4, 1, 4, 10, '#F4A261', OUTLINE);
                px(5, 2, '#FFF3B0', 2, 8);
            }
        });
    },

    _createHoneyTexture (scene, key)
    {
        this._makeCanvas(scene, key, 14, 16, 3, ({ px, box }) => {
            box(3, 1, 8, 3, '#E07A5F', OUTLINE);
            box(2, 4, 10, 11, '#FFB703', OUTLINE);
            px(3, 5, '#FFF3B0', 8, 2);
            px(4, 8, '#FB8500', 6, 5);
            px(5, 6, '#FFFFFF', 2, 2);
            px(10, 10, '#FFFFFF', 1, 2);
        });
    },

    _createMysteryParcelTexture (scene, key)
    {
        this._makeCanvas(scene, key, 16, 16, 3, ({ px, box }) => {
            box(2, 3, 12, 11, '#72EFDD', OUTLINE);
            px(3, 4, '#C7F9CC', 10, 3);
            px(7, 4, '#FFD166', 2, 9);
            px(3, 8, '#FFD166', 10, 2);
            box(5, 1, 6, 3, '#FF5E6C', OUTLINE);
            px(4, 5, '#FFFFFF', 2, 1);
        });
    },

    _createMimicPackageTexture (scene, key, frame)
    {
        // 24 x 20 @ 3x => 72 x 60 goofy Chompy Mimic box monster!
        this._makeCanvas(scene, key, 24, 20, 3, ({ px, box }) => {
            const isChomp = frame === 2;
            // Mischievous purple & gold monster box
            box(2, isChomp ? 1 : 3, 20, isChomp ? 18 : 16, '#7B2CBF', OUTLINE);
            px(3, isChomp ? 2 : 4, '#9D4EDD', 18, 5);
            px(19, 5, '#5A189A', 2, 12);
            // Gold trim bands
            px(2, 8, '#FFD166', 20, 2);
            // Glowing mischievous yellow eyes with slit pupils
            box(5, isChomp ? 3 : 4, 5, 4, '#FFD166', OUTLINE);
            px(7, isChomp ? 4 : 5, '#2A1E2E', 2, 2);
            box(14, isChomp ? 3 : 4, 5, 4, '#FFD166', OUTLINE);
            px(15, isChomp ? 4 : 5, '#2A1E2E', 2, 2);

            // Wide toothy grin (opens huge during chomp!)
            const mouthH = isChomp ? 8 : 5;
            box(4, isChomp ? 10 : 12, 16, mouthH, '#FF4D6D', OUTLINE);
            // Sharp pixel fangs!
            px(6, isChomp ? 11 : 13, '#FFFFFF', 2, 2);
            px(11, isChomp ? 11 : 13, '#FFFFFF', 2, 2);
            px(16, isChomp ? 11 : 13, '#FFFFFF', 2, 2);
            px(8, isChomp ? 15 : 15, '#FFFFFF', 2, 1);
            px(14, isChomp ? 15 : 15, '#FFFFFF', 2, 1);

            // Wiggly pink tongue peeking out!
            if (frame === 1 || isChomp)
            {
                box(10, isChomp ? 16 : 15, 4, 4, '#FF8FA3', OUTLINE);
            }
        });
    },

    _createMimicPickupTexture (scene, key, frame)
    {
        // 16 x 16 @ 3x => Sneaky disguised trap box that peeks yellow eyes on frame 1!
        this._makeCanvas(scene, key, 16, 16, 3, ({ px, box }) => {
            box(2, 3, 12, 11, frame === 1 ? '#8E44AD' : '#72EFDD', OUTLINE);
            px(3, 4, frame === 1 ? '#B565D9' : '#C7F9CC', 10, 3);
            px(7, 4, '#FFD166', 2, 9);
            px(3, 8, '#FFD166', 10, 2);
            box(5, 1, 6, 3, '#FF5E6C', OUTLINE);
            if (frame === 1)
            {
                // Sneaky glowing yellow monster eyes + tiny teeth peek!
                px(4, 6, '#FFD166', 3, 2);
                px(9, 6, '#FFD166', 3, 2);
                px(5, 6, OUTLINE, 1, 2);
                px(10, 6, OUTLINE, 1, 2);
                px(5, 11, '#FFFFFF', 2, 1);
                px(9, 11, '#FFFFFF', 2, 1);
            }
            else
            {
                px(4, 5, '#FFFFFF', 2, 1);
            }
        });
    },

    _createBananaTexture (scene, key)
    {
        // 16 x 14 @ 3x => bright slippery yellow banana peel!
        this._makeCanvas(scene, key, 16, 14, 3, ({ px, box }) => {
            // Stem crown
            box(6, 1, 4, 3, '#8B5A2B', OUTLINE);
            // Left, center, right splayed peels
            box(1, 7, 5, 5, '#FFD166', OUTLINE);
            box(5, 4, 6, 7, '#FFE066', OUTLINE);
            box(10, 7, 5, 5, '#F4A261', OUTLINE);
            px(6, 5, '#FFF8CC', 3, 3);
            px(2, 9, '#FFF8CC', 2, 2);
            px(11, 9, '#FFF8CC', 2, 1);
        });
    },

    _createBarrierTexture (scene, key)
    {
        // 28 x 16 @ 3x => crisp 2.5D red/white striped wooden roadblock barrier
        this._makeCanvas(scene, key, 28, 16, 3, ({ px, box }) => {
            // Legs
            box(3, 10, 4, 5, '#8D5524', OUTLINE);
            box(21, 10, 4, 5, '#8D5524', OUTLINE);
            // Top beam
            box(1, 2, 26, 9, '#FFFFFF', OUTLINE);
            px(2, 3, '#FFF8EB', 24, 2);
            for (let sx = 3; sx < 24; sx += 6)
            {
                px(sx, 3, '#FF4D6D', 3, 6);
            }
            // Flashing yellow top reflectors
            box(3, 0, 3, 3, '#FFD166', OUTLINE);
            box(22, 0, 3, 3, '#FFD166', OUTLINE);
        });
    },

    _createMoonTexture (scene, key)
    {
        // 18 x 18 @ 3x => glowing pastel yellow crescent moon
        this._makeCanvas(scene, key, 18, 18, 3, ({ px }) => {
            px(5, 2, '#FFF3B0', 8, 14);
            px(3, 4, '#FFF3B0', 11, 10);
            px(2, 6, '#FFF3B0', 12, 6);
            // Cut inner crescent shadow in soft twilight blue-gold
            px(9, 4, 'rgba(0,0,0,0)', 5, 10);
            px(6, 4, '#FFFDF0', 4, 2);
            px(4, 7, '#FFFDF0', 3, 5);
            // Little stars around moon
            px(14, 3, '#FFFFFF', 2, 2);
            px(15, 12, '#FFD166', 1, 2);
        });
    },

    _createRoadLampTexture (scene, key, lit)
    {
        // 12 x 26 @ 3x => cute retro pixel street lamp (warm amber light at night!)
        this._makeCanvas(scene, key, 12, 26, 3, ({ px, box }) => {
            box(4, 22, 4, 3, '#4A4E69', OUTLINE);
            box(5, 6, 2, 17, '#6C757D', OUTLINE);
            box(2, 2, 8, 5, lit ? '#FFD166' : '#BDE0FE', OUTLINE);
            if (lit)
            {
                px(3, 3, '#FFFDF0', 6, 3);
            }
            box(1, 0, 10, 3, '#2A1E2E', OUTLINE);
        });
    },

    _createTreePineTexture (scene, key)
    {
        // 20 x 28 @ 3x => layered 2.5D pixel pine tree
        this._makeCanvas(scene, key, 20, 28, 3, ({ px, box }) => {
            box(8, 20, 4, 7, '#8D5524', OUTLINE);
            box(2, 14, 16, 7, '#2D6A4F', OUTLINE);
            px(4, 15, '#40916C', 10, 4);
            box(4, 8, 12, 7, '#40916C', OUTLINE);
            px(5, 9, '#52B788', 8, 4);
            box(6, 2, 8, 7, '#52B788', OUTLINE);
            px(7, 3, '#74C69D', 5, 3);
        });
    },

    _createTreeBlossomTexture (scene, key)
    {
        // 22 x 26 @ 3x => fluffy pastel cherry-blossom / apple tree!
        this._makeCanvas(scene, key, 22, 26, 3, ({ px, box }) => {
            box(9, 17, 4, 8, '#9C6644', OUTLINE);
            box(3, 6, 16, 12, '#FF8FA3', OUTLINE);
            box(1, 9, 20, 7, '#FF8FA3', OUTLINE);
            box(5, 3, 12, 6, '#FFB3C1', OUTLINE);
            px(6, 5, '#FFE5EC', 8, 3);
            px(4, 11, '#FFE5EC', 3, 2);
            px(14, 10, '#FF5C8A', 2, 2);
            px(8, 13, '#FF5C8A', 2, 2);
        });
    },

    _createSheepTexture (scene, key)
    {
        // 14 x 11 @ 3x => cute fluffy grazing pixel sheep!
        this._makeCanvas(scene, key, 14, 11, 3, ({ px, box }) => {
            px(4, 8, OUTLINE, 2, 3);
            px(9, 8, OUTLINE, 2, 3);
            box(3, 2, 9, 7, '#FFFDF7', OUTLINE);
            px(4, 3, '#FFFFFF', 6, 4);
            box(1, 3, 4, 4, '#3D314A', OUTLINE);
            px(2, 4, '#FFFFFF', 1, 1);
            px(0, 4, '#3D314A', 1, 2);
        });
    },

    _createCloudTexture (scene, key, w, h, scale)
    {
        this._makeCanvas(scene, key, w, h, scale, ({ px }) => {
            px(3, 4, '#DDF2FD', w - 6, h - 5);
            px(1, 6, '#DDF2FD', w - 2, h - 8);
            px(4, 2, '#FFFFFF', w - 9, h - 5);
            px(7, 0, '#FFFFFF', Math.floor(w * 0.45), 4);
            px(2, 5, '#FFFFFF', w - 5, 4);
            px(3, h - 3, '#BCE0F7', w - 6, 2);
        });
    },

    _createWindmillIslandTexture (scene, key)
    {
        // Floating 2.5D island tower without blades (blades rotate separately!)
        this._makeCanvas(scene, key, 28, 30, 3, ({ px, box }) => {
            box(2, 20, 24, 5, '#6ECB63', OUTLINE);
            box(4, 24, 20, 4, '#C2855C', OUTLINE);
            box(7, 27, 14, 2, '#99603D', OUTLINE);
            px(4, 21, '#9AE66E', 18, 2);
            box(9, 8, 10, 13, '#FFF8EB', OUTLINE);
            box(8, 5, 12, 4, '#FF6F61', OUTLINE);
            px(12, 15, '#99603D', 4, 5);
            px(12, 10, '#4EA8DE', 3, 3);
        });
    },

    _createWindmillBladesTexture (scene, key)
    {
        this._makeCanvas(scene, key, 18, 18, 3, ({ box }) => {
            box(8, 1, 2, 16, '#FFD166', OUTLINE);
            box(1, 8, 16, 2, '#FFD166', OUTLINE);
            box(7, 7, 4, 4, '#E07A5F', OUTLINE);
        });
    },

    _createBalloonTexture (scene, key)
    {
        this._makeCanvas(scene, key, 16, 22, 3, ({ px, box }) => {
            box(2, 1, 12, 12, '#FF6F61', OUTLINE);
            px(5, 2, '#FFD166', 6, 10);
            px(7, 2, '#4ECDC4', 2, 10);
            px(4, 3, '#FFFFFF', 2, 3);
            px(5, 13, OUTLINE, 1, 3);
            px(10, 13, OUTLINE, 1, 3);
            box(5, 16, 6, 5, '#B5651D', OUTLINE);
        });
    },

    _createPlaneTexture (scene, key, frame)
    {
        // 44 x 18 @ 3x => 132 x 54 cheerful pixel propeller plane trailing a golden sky banner!
        this._makeCanvas(scene, key, 44, 18, 3, ({ px, box }) => {
            // Trailing golden sky banner + ropes
            px(13, 8, '#FFF8EB', 3, 1);
            box(0, 6, 13, 6, '#FFD166', OUTLINE);
            px(2, 8, '#FF5E6C', 3, 2);
            px(6, 8, '#4ECDC4', 3, 2);
            px(10, 8, '#FF5E6C', 2, 2);

            // Tail fin + fuselage
            box(16, 3, 5, 6, '#FF5E6C', OUTLINE);
            box(17, 7, 19, 6, '#FFF8EB', OUTLINE);
            px(19, 9, '#FF5E6C', 14, 2);
            // Cute pilot cockpit + goggles
            box(24, 3, 7, 5, '#72EFDD', OUTLINE);
            px(26, 4, '#FFFFFF', 2, 2);
            // Top wing + underside wing
            box(22, 11, 11, 3, '#4EA8DE', OUTLINE);
            px(24, 12, '#A8E6FF', 7, 1);

            // Nose cone + spinning propeller blur
            box(35, 7, 4, 6, '#FFD166', OUTLINE);
            if (frame === 0)
            {
                px(39, 3, OUTLINE, 2, 12);
                px(39, 5, '#E2ECE9', 2, 8);
            }
            else
            {
                px(39, 6, OUTLINE, 2, 6);
                px(39, 7, '#FFFFFF', 2, 4);
            }
        });
    },

    _createBirdTexture (scene, key, frame)
    {
        // 12 x 10 @ 3x => 36 x 30 flapping sky-bird
        this._makeCanvas(scene, key, 12, 10, 3, ({ px, box }) => {
            box(3, 4, 6, 4, '#FFF8EB', OUTLINE);
            px(8, 5, '#FFD166', 2, 2);
            px(7, 5, OUTLINE, 1, 1);
            if (frame === 0)
            {
                // Wings up
                box(4, 1, 3, 4, '#87D4F5', OUTLINE);
            }
            else
            {
                // Wings down
                box(4, 6, 3, 3, '#87D4F5', OUTLINE);
            }
        });
    },

    _createRoadPostTexture (scene, key)
    {
        // 10 x 18 @ 3x => 30 x 54 cute 2.5D wooden highway bollard with flower tuft
        this._makeCanvas(scene, key, 10, 18, 3, ({ px, box }) => {
            box(2, 2, 6, 13, '#FFF8EB', OUTLINE);
            px(3, 5, '#FF6F61', 4, 2);
            px(3, 9, '#FF6F61', 4, 2);
            px(6, 3, '#D9C8B4', 1, 11);
            box(1, 13, 8, 4, '#6ECB63', OUTLINE);
            px(2, 14, '#FFD166', 2, 2);
        });
    },

    _createRoadFlowerTexture (scene, key)
    {
        // 12 x 12 @ 3x => 36 x 36 cute wildflower tuft
        this._makeCanvas(scene, key, 12, 12, 3, ({ px, box }) => {
            box(1, 7, 10, 4, '#52B788', OUTLINE);
            px(3, 5, '#6ECB63', 2, 3);
            px(7, 5, '#6ECB63', 2, 3);
            box(2, 2, 4, 4, '#FF758F', OUTLINE);
            px(3, 3, '#FFD166', 2, 2);
            box(7, 3, 4, 4, '#FFF8EB', OUTLINE);
            px(8, 4, '#FFD166', 2, 2);
        });
    },

    _createUnderCloudTexture (scene, key)
    {
        this._makeCanvas(scene, key, 24, 12, 3, ({ px }) => {
            px(4, 2, '#FFFFFF', 16, 7);
            px(1, 4, '#FFFFFF', 22, 5);
            px(4, 8, '#DDF2FD', 16, 3);
            px(2, 6, '#BCE0F7', 20, 2);
        });
    },

    _createShadowTexture (scene, key)
    {
        this._makeCanvas(scene, key, 18, 6, 3, ({ px }) => {
            px(3, 1, 'rgba(35, 25, 45, 0.28)', 12, 4);
            px(1, 2, 'rgba(35, 25, 45, 0.22)', 16, 2);
        });
    },

    _createParticleTexture (scene, key)
    {
        this._makeCanvas(scene, key, 2, 2, 3, ({ px }) => {
            px(0, 0, '#FFFFFF', 2, 2);
        });
    },

    _createIconAudio (scene, key, enabled)
    {
        this._makeCanvas(scene, key, 14, 14, 3, ({ px, box }) => {
            box(0, 0, 14, 14, '#FFF8EB', OUTLINE);
            px(1, 1, '#FFFFFF', 12, 2);
            px(3, 5, OUTLINE, 2, 4);
            px(5, 4, OUTLINE, 2, 6);
            px(7, 3, OUTLINE, 1, 8);
            if (enabled)
            {
                px(9, 5, '#3FC1C9', 1, 4);
                px(11, 4, '#3FC1C9', 1, 6);
            }
            else
            {
                px(9, 5, '#FF5E6C', 1, 1);
                px(11, 5, '#FF5E6C', 1, 1);
                px(10, 6, '#FF5E6C', 1, 2);
                px(9, 8, '#FF5E6C', 1, 1);
                px(11, 8, '#FF5E6C', 1, 1);
            }
        });
    },

    _createIconPause (scene, key)
    {
        this._makeCanvas(scene, key, 14, 14, 3, ({ px, box }) => {
            box(0, 0, 14, 14, '#FFF8EB', OUTLINE);
            px(1, 1, '#FFFFFF', 12, 2);
            px(4, 4, OUTLINE, 2, 6);
            px(8, 4, OUTLINE, 2, 6);
        });
    },

    _createIconCoin (scene, key)
    {
        this._makeCanvas(scene, key, 10, 10, 3, ({ px, box }) => {
            box(1, 1, 8, 8, '#FFD166', OUTLINE);
            px(2, 2, '#FFF3B0', 6, 6);
            px(4, 3, '#E09F1F', 2, 4);
        });
    },

    _createIconCrown (scene, key)
    {
        this._makeCanvas(scene, key, 12, 10, 3, ({ px, box }) => {
            box(1, 3, 10, 6, '#FFD166', OUTLINE);
            px(1, 1, '#FFD166', 2, 3);
            px(5, 1, '#FFD166', 2, 3);
            px(9, 1, '#FFD166', 2, 3);
            px(3, 5, '#FF5E6C', 2, 2);
            px(7, 5, '#4ECDC4', 2, 2);
        });
    },

    _createIconFlip (scene, key)
    {
        this._makeCanvas(scene, key, 14, 14, 3, ({ px }) => {
            px(4, 2, '#FFFFFF', 6, 2);
            px(2, 4, '#FFFFFF', 2, 5);
            px(10, 4, '#FFFFFF', 2, 3);
            px(4, 9, '#FFFFFF', 6, 2);
            px(9, 2, '#FFD166', 3, 3);
            px(11, 4, '#FFD166', 2, 2);
        });
    },

    _createIconLock (scene, key)
    {
        this._makeCanvas(scene, key, 10, 12, 3, ({ px, box }) => {
            box(2, 1, 6, 5, '#D8E2EC', OUTLINE);
            px(4, 2, '#4A5568', 2, 3);
            box(1, 5, 8, 6, '#FFD166', OUTLINE);
            px(4, 7, OUTLINE, 2, 2);
        });
    },

    _createHandSwipe (scene, key)
    {
        this._makeCanvas(scene, key, 14, 16, 3, ({ px, box }) => {
            box(4, 1, 4, 8, '#FFF5E1', OUTLINE);
            box(2, 6, 10, 8, '#FFF5E1', OUTLINE);
            px(5, 2, '#FFFFFF', 2, 4);
            px(7, 7, '#F2A65A', 3, 2);
        });
    }
};
