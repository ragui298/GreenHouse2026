import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, defer, firstValueFrom, from, shareReplay } from 'rxjs';
import { environment } from '../../../environments/environment';

// El backend está en el plan gratuito de Render: si pasa un rato sin uso (o
// el keep-alive de cron-job.org se deshabilita), la instancia se duerme y la
// primera visita tiene que esperar ~2 minutos a que arranque. Sin aviso, eso
// se ve igual que "el sistema está caído". Este servicio detecta ese caso,
// avisa en pantalla y va reintentando hasta que el servidor responde.
const INTERVALO_MS = 5000;
const ESPERA_MAXIMA_MS = 4 * 60 * 1000;

export type EstadoServidor = 'desconocido' | 'listo' | 'despertando' | 'sin-conexion';

@Injectable({ providedIn: 'root' })
export class ServidorService {
  private readonly saludUrl = `${environment.apiUrl}/salud`;

  readonly estado = signal<EstadoServidor>('desconocido');

  private enCurso: Observable<boolean> | null = null;

  constructor(private http: HttpClient) {}

  // Errores que indican "no hay servidor" (dormido o arrancando) y no un
  // error de la aplicación: sin respuesta (0, incluye el timeout del
  // interceptor) o la respuesta del proxy de Render mientras arranca.
  static esErrorDeConexion(error: any): boolean {
    return [0, 502, 503, 504].includes(error?.status);
  }

  /**
   * Espera a que el backend responda. Devuelve true cuando está listo o false
   * si tras ESPERA_MAXIMA_MS sigue sin responder. Si ya hay una espera en
   * curso, la comparte en vez de abrir otra.
   */
  esperar(): Observable<boolean> {
    if (!this.enCurso) {
      this.enCurso = defer(() => from(this.esperarHastaListo())).pipe(shareReplay(1));
    }
    return this.enCurso;
  }

  private async esperarHastaListo(): Promise<boolean> {
    const limite = Date.now() + ESPERA_MAXIMA_MS;
    // Si la primera consulta tarda, el servidor está arrancando: se avisa ya,
    // sin esperar a que falle.
    const aviso = setTimeout(() => this.estado.set('despertando'), 3000);
    try {
      while (true) {
        try {
          await firstValueFrom(this.http.get(this.saludUrl, { responseType: 'text' }));
          this.estado.set('listo');
          return true;
        } catch {
          if (Date.now() >= limite) {
            this.estado.set('sin-conexion');
            return false;
          }
          this.estado.set('despertando');
          await new Promise(r => setTimeout(r, INTERVALO_MS));
        }
      }
    } finally {
      clearTimeout(aviso);
      this.enCurso = null;
    }
  }
}
