import { Injectable, signal } from '@angular/core';
import { CreateMLCEngine, MLCEngineInterface, InitProgressReport, ChatCompletionMessageParam } from "@mlc-ai/web-llm";

@Injectable({
  providedIn: 'root'
})
export class AiService {
  private engine?: MLCEngineInterface;
  readonly progress = signal(0);
  readonly status = signal('SISTEMA OFFLINE');
  readonly isReady = signal(false);
  readonly isLoading = signal(false);
  readonly elapsedTime = signal(0);

  private readonly selectedModel = "Phi-3-mini-4k-instruct-q4f16_1-MLC";

  async init() {
    if (this.engine) return;
    this.isLoading.set(true);
    this.status.set('SINCRO NEURAL...');
    
    try {
      const initProgressCallback = (report: InitProgressReport) => {
        this.status.set(report.text);
        const match = report.text.match(/\[(\d+)\/(\d+)\]/);
        if (match) {
          const current = parseInt(match[1]);
          const total = parseInt(match[2]);
          this.progress.set(Math.round((current / total) * 100));
        }
      };

      this.engine = await CreateMLCEngine(this.selectedModel, { initProgressCallback });
      this.isReady.set(true);
      this.status.set('SISTEMA ONLINE');
    } catch (error) {
      this.status.set('ERROR DE VÍNCULO');
    } finally {
      this.isLoading.set(false);
    }
  }

  async generateRoadmap(topic: string) {
    if (!this.engine) await this.init();
    if (!this.engine) throw new Error("MOTOR NO INICIALIZADO");

    this.isLoading.set(true);
    this.elapsedTime.set(0);
    this.status.set(`ANALIZANDO...`);

    const timer = setInterval(() => {
      this.elapsedTime.update(v => v + 1);
    }, 1000);
    
    try {
      const messages: ChatCompletionMessageParam[] = [
        { 
          role: "system", 
          content: `Eres un experto en pedagogía. Genera un ROADMAP en JSON COMPRIMIDO.
          SOLO RESPONDE EL JSON. SIN MARKDOWN. SIN EXPLICACIONES.
          ESTRUCTURA EXACTA:
          {"title": "...", "description": "...", "phases": [{"name": "...", "topics": ["..."], "projects": ["..."]}]}
          Usa máximo 2 fases para asegurar que el JSON no se corte.`
        },
        { role: "user", content: `Roadmap para: ${topic}` }
      ];

      const reply = await this.engine.chat.completions.create({
        messages,
        temperature: 0,
        max_tokens: 400
      });

      clearInterval(timer);
      const content = reply.choices[0].message.content || '{}';
      console.log("RAW AI OUTPUT:", content); // Ver en consola para depurar
      
      const cleaned = this.robustCleanJson(content);
      return JSON.parse(cleaned);
    } catch (e) {
      clearInterval(timer);
      console.error("Critical JSON error:", e);
      throw new Error("Error de síntesis neural. Por favor, intenta con un tema más breve.");
    } finally {
      this.isLoading.set(false);
    }
  }

  private robustCleanJson(text: string): string {
    let cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
    
    // Buscar el primer '{' y el último '}'
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end !== -1) {
      cleaned = cleaned.substring(start, end + 1);
    }

    // Reparar errores comunes de comas y comillas
    cleaned = cleaned.replace(/,\s*\]/g, ']'); // Comas al final de arrays
    cleaned = cleaned.replace(/,\s*\}/g, '}'); // Comas al final de objetos
    cleaned = cleaned.replace(/\\"/g, '"');      // Escapes dobles innecesarios
    
    // Si falta cerrar el array de fases o el objeto principal
    if (!cleaned.endsWith('}')) {
        if (!cleaned.includes(']')) cleaned += ']}';
        else cleaned += '}';
    }

    return cleaned;
  }
}
