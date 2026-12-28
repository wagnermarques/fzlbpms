import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatTabsModule } from '@angular/material/tabs';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';

export interface Application {
  name: string;
  url: string;
  description?: string;
  credentials?: {
    user: string;
    pass: string;
  };
  processes?: {
    name: string;
    url: string;
    description?: string;
  }[];
}

@Component({
  selector: 'app-apps-home-view',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatTabsModule, MatCardModule, MatIconModule],
  templateUrl: './apps-home-view.html',
  styleUrls: ['./apps-home-view.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppsHomeView {
  // Same-origin apps are reverse-proxied by fzl-nginx, so relative paths
  // work from whatever host/IP the admin app is accessed from. BPMN Drawer
  // is proxied at /bpmndrawer/ (containers/fzl-nginx/nginx-shared/app-server.conf)
  // rather than addressed by its container port directly, so it always
  // inherits the page's own scheme/host/TLS instead of needing its own cert.
  applications = signal<Application[]>([
    {
      name: 'Flowable BPM',
      url: '/flowable-ui/',
      description: 'BPMN 2.0 Process engine — Modeler, Task, Admin and IDM apps bundled in a single UI (v6.7.2).',
      credentials: { user: 'admin', pass: 'test' },
      processes: [
        {
          name: 'Painel de Instâncias & Diagramas BPMS (Camel)',
          url: '/fzlbpmsadmin/process-instances',
          description: 'Painel completo de controle, execução e visualização gráfica com bpmn-js via Apache Camel.',
        },
        {
          name: 'Ver diagrama do processo (create-moodle-user)',
          url: '/fzlbpmsadmin/process-diagram/create-moodle-user',
          description: 'Renders the deployed BPMN diagram graphically with bpmn-js, right here in fzlbpmsadmin.',
        },
      ],
    },
    {
      name: 'BPMN Drawer',
      url: '/bpmndrawer/',
      description: 'Web-based BPMN 2.0 modeler (bpmn-js) for designing and editing process diagrams.',
    },
    {
      name: 'Orbeon Forms',
      url: '/orbeon/',
      description: 'Open-source forms platform (Community Edition) — visual Form Builder and Form Runner for process start forms and data collection.',
    },
    {
      name: 'Moodle',
      url: '/moodle',
      description: 'Learning Management System (LMS) for educational workflows.',
      credentials: { user: 'admin', pass: 'admin' },
      processes: [
        {
          name: 'Criar usuário no Moodle',
          url: '/orbeon/fr/fzlbpms/create-moodle-user/new',
          description: 'Start the create-moodle-user BPMN process (creates the account in both Keycloak and Moodle). Requires the Keycloak login gate in front of Orbeon.',
        },
      ],
    },
    {
      name: 'Keycloak',
      url: '/auth/',
      description: 'Identity and Access Management (IAM) for centralized authentication.',
      credentials: { user: 'admin', pass: 'admin' },
    },
    {
      name: 'Administração de Usuários',
      url: '/fzlbpmsadmin/users',
      description: 'Gerencia usuários e roles no Keycloak (fzl-tasktodayapp, Chamadas Online e futuras apps) — requer a role "admin". Mesma seção também disponível no menu lateral "Usuários".',
    },
    {
      name: 'Configurações',
      url: '/fzlbpmsadmin/settings',
      description: 'Configurações persistidas do stack — ex.: acesso público ao console do Keycloak. Requer a role "admin". Mesma seção também disponível no menu lateral "Configurações".',
    },
    {
      name: 'Karaf Console',
      url: '/karafconsole/',
      description: 'Web console for Apache Karaf (OSGi container), managing bundles and services.',
      credentials: { user: 'karaf', pass: 'karaf' },
    },
    {
      name: 'Hawtio',
      url: '/hawtio/',
      description: 'Management console for Apache Camel routes, JMX mbeans, Jolokia, and OSGi runtime diagnostics.',
      credentials: { user: 'karaf', pass: 'karaf' },
      processes: [
        {
          name: 'Contatemeantes location log (live)',
          url: '/hawtio/logs?nid=camelContexts',
          description: 'Hawtio\'s live log tail, landing straight on the Logs tab — watch "contatemeantes-upsert-location" entries as GPS locations come in from the mobile app. No text-filter query param exists (verified against this Hawtio version), only a Level dropdown in the UI — scan the Logger column or use that dropdown once here.',
        },
      ],
    },
    {
      name: 'Theia IDE',
      url: '/theia/',
      description: 'Cloud and desktop IDE for code editing, terminal access, and development workspace.',
    },
    {
      name: 'Smart Home',
      url: '/smarthome/admin',
      description: 'Painel administrativo de automação residencial (Apache Karaf / Camel) — descoberta local LAN (Tuya UDP 6666/6667/7000 e TCP 6668) e catálogo de dispositivos Wi-Fi/Zigbee no PostgreSQL. Protegido via Keycloak SSO (oauth2-proxy).',
      processes: [
        {
          name: 'Smart Home PWA (fzl-fund-ui)',
          url: '/smarthome-pwa/',
          description: 'Frontend PWA (bundle smarthome-pwa) baseado no appshell fzl-fund-ui.',
        },
        {
          name: 'Healthcheck da API (smarthome)',
          url: '/smarthome/health',
          description: 'Verifica o status do bundle OSGi smarthome no Apache Karaf.',
        },
        {
          name: 'Catálogo de Dispositivos (JSON)',
          url: '/smarthome/devices',
          description: 'Lista em JSON os dispositivos cadastrados no PostgreSQL (smarthome_devices).',
        },
      ],
    },
  ]);
}
