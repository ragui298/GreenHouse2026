import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ServidorService } from './core/services/servidor.service';
import { AuthService } from './core/services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    @if (servidor.estado() === 'despertando' && auth.username()) {
      <div class="aviso-global" role="status">
        Iniciando el sistema, puede tardar hasta 2 minutos. La pantalla se cargará sola.
      </div>
    }
    <router-outlet></router-outlet>
  `,
  styles: [`
    .aviso-global {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      z-index: 1000;
      padding: 10px 16px;
      background: rgb(232, 163, 61);
      color: #2b2b2b;
      font-size: 14px;
      font-weight: 500;
      text-align: center;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
    }
  `]
})
export class AppComponent {
  // Avisa en cualquier pantalla (no solo en el login) cuando el servidor
  // está arrancando: ver ServidorService. En el login no hace falta, porque
  // esa pantalla ya muestra su propio aviso.
  readonly servidor = inject(ServidorService);
  readonly auth = inject(AuthService);
}
