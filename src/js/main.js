import Trainer from './trainer.js';
import Hover from './hover.js';
import { setupOfflineInstall } from './install.js';
import { restoreMigratedSettings } from './migrate-settings.js';

restoreMigratedSettings();
setupOfflineInstall();
new Hover();
new Trainer(document.querySelector('[data-clef-trainer]'));
