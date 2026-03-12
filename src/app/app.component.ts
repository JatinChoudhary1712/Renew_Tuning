import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.component.html'
})
export class AppComponent {
  // Display title used by Angular starter scaffold and useful in debugging.
  title = 'renew-chatbot-angular';
}
