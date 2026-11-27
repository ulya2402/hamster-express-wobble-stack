import { Scene } from 'phaser';
import { YouTubePlayables } from '../YouTubePlayables';
import { sanitizeSaveData } from '../data/GameData';
import { SoundFX } from '../audio/SoundFX';

export class Boot extends Scene
{
    constructor ()
    {
        super('Boot');
    }

    async create ()
    {
        let loadedRaw = null;

        try
        {
            loadedRaw = await YouTubePlayables.withTimeout(YouTubePlayables.loadData(), 1000);
        }
        catch (error)
        {
            console.warn('loadData fallback to defaults:', error?.message || error);
        }

        const saveData = sanitizeSaveData(loadedRaw);

        this.registry.set('saveData', saveData);
        this.registry.set('highScore', saveData.highScore);
        this.registry.set('bestStack', saveData.bestStack);
        this.registry.set('coins', saveData.coins);
        this.registry.set('unlockedSkins', saveData.unlockedSkins);
        this.registry.set('activeSkin', saveData.activeSkin);

        this.registry.set('gameActive', false);
        this.registry.set('hudScore', 0);
        this.registry.set('hudStack', 3);
        this.registry.set('hudCoins', saveData.coins);

        YouTubePlayables.setOnPause(() => {
            SoundFX.setPaused(true);
            this.game.pause();
        });

        YouTubePlayables.setOnResume(() => {
            this.game.resume();
            SoundFX.setPaused(false);
        });

        if (typeof document !== 'undefined' && !window.__hamsterVisibilityBound)
        {
            window.__hamsterVisibilityBound = true;
            document.addEventListener('visibilitychange', () => {
                SoundFX.setPaused(document.hidden);
            });
        }

        this.scene.start('Preloader');
    }
}
