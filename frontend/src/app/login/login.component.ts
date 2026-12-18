import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { ServidorService } from '../core/services/servidor.service';
import { LoginRequest } from '../core/models/auth.model';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  readonly servidor = inject(ServidorService);

  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly mostrarPassword = signal(false);

  readonly form = this.fb.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]]
  });

  // Despierta el servidor apenas se abre la pantalla: si estaba dormido,
  // arranca mientras el usuario escribe su usuario y contraseña.
  ngOnInit(): void {
    this.servidor.esperar().subscribe();
  }

  toggleMostrarPassword(): void {
    this.mostrarPassword.update(v => !v);
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.cargando.set(true);
    this.error.set(null);

    const { username, password } = this.form.getRawValue();
    this.ingresar({ username: username!, password: password! }, true);
  }

  // Si el servidor estaba dormido, espera a que despierte y reintenta una
  // vez sola, sin que el usuario tenga que volver a tocar "Ingresar".
  private ingresar(credenciales: LoginRequest, reintentar: boolean): void {
    this.authService.login(credenciales).subscribe({
      next: () => {
        this.router.navigate(['/home']);
      },
      error: (err) => {
        if (reintentar && ServidorService.esErrorDeConexion(err)) {
          this.servidor.esperar().subscribe(listo => {
            if (listo) {
              this.ingresar(credenciales, false);
            } else {
              this.cargando.set(false);
              this.error.set('No se pudo conectar con el servidor. Intentá de nuevo en unos minutos.');
            }
          });
          return;
        }
        this.cargando.set(false);
        if (err.status === 401 || err.status === 403) {
          this.error.set('Usuario o contraseña incorrectos.');
        } else {
          this.error.set('No se pudo conectar con el servidor. Intentá de nuevo.');
        }
      }
    });
  }
}
