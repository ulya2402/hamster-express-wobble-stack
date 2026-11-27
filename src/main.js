import Phaser from 'phaser';
import { Boot } from './scenes/Boot';
import { Preloader } from './scenes/Preloader';
import { MainMenu } from './scenes/MainMenu';
import { Game } from './scenes/Game';
import { GameOver } from './scenes/GameOver';
import { UI } from './scenes/UI';
import { YouTubePlayables } from './YouTubePlayables';

// Calling YouTubePlayables.boot waits until the document has loaded
// and the YouTube Playables API is ready before starting Phaser.
YouTubePlayables.boot(() => {

    new Phaser.Game({
        type: Phaser.AUTO,
        width: 600,
        height: 900,
        parent: 'gameParent',
        backgroundColor: '#62b6e6',
        pixelArt: true,
        antialias: false,
        roundPixels: true,
        scale: {
            mode: Phaser.Scale.EXPAND,
            autoCenter: Phaser.Scale.CENTER_BOTH
        },
        scene: [
            Boot,
            Preloader,
            MainMenu,
            Game,
            GameOver,
            UI
        ]
    });

});
