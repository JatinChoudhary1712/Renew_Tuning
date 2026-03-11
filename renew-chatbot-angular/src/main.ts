// Application bootstrap entry point.
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

// Bootstraps the standalone Angular app with shared providers.
bootstrapApplication(AppComponent, appConfig)
  .catch((err) => console.error(err));
