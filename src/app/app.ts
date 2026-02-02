import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AiService } from './services/ai.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  aiService = inject(AiService);
  
  topic = signal('');
  roadmap = signal<any>(null);
  error = signal('');

  async onInitCerebro() {
    console.log("BOTÓN PULSADO: Intentando despertar a CEREBRO...");
    try {
      await this.aiService.init();
      console.log("Llamada a aiService.init() completada.");
    } catch (e) {
      console.error("Error crítico en el componente al iniciar:", e);
      this.error.set("No se pudo iniciar el proceso.");
    }
  }

  async onGenerate() {
    const currentTopic = this.topic().trim();
    if (!currentTopic) return;
    
    console.log("INICIANDO ESCANEO PARA:", currentTopic);
    this.error.set('');
    
    try {
      const result = await this.aiService.generateRoadmap(currentTopic);
      this.roadmap.set(result);
    } catch (e: any) {
      this.error.set(e.message || 'Error en la conexión con los especialistas.');
      console.error(e);
    }
  }
}
