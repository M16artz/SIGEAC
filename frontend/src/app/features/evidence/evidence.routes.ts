import { Routes } from '@angular/router';
import { roleGuard } from '../access/access.guard';
import { EvidenceAuditPage} from './pages/evidence-audit.page';
import {EvidenceEditorPage} from './pages/evidence-editor.page';
import {EvidenceHistoryPage} from './pages/evidence-history.page';
import {EvidenceListPage} from './pages/evidence-list.page';
import {EvidenceVersionPage} from './pages/evidence-version.page';

const responsible = ['RESPONSIBLE'];
const auditors = ['FUNCTIONAL_ADMIN', 'COORDINATOR'];

export const EVIDENCE_ROUTES: Routes = [
  {path: '', component: EvidenceListPage, pathMatch: 'full', canActivate: [roleGuard],
    data: {roles: responsible, moduleAccess: 'evidence'}, title: 'Evidencias'},
  {path: 'new', component: EvidenceEditorPage, canActivate: [roleGuard],
    data: {roles: responsible, moduleAccess: 'evidence'}, title: 'Nueva evidencia'},
  {path: 'versions/:versionId', component: EvidenceVersionPage, canActivate: [roleGuard],
    data: {roles: responsible, moduleAccess: 'evidence'}, title: 'Cobertura y versión de evidencia'},
  {path: 'versions/:versionId/edit', component: EvidenceEditorPage, canActivate: [roleGuard],
    data: {roles: responsible, moduleAccess: 'evidence'}, title: 'Editar borrador de evidencia'},
  {path: 'versions/:versionId/history', component: EvidenceHistoryPage, canActivate: [roleGuard],
    data: {roles: responsible, moduleAccess: 'evidence'}, title: 'Historial de versiones'},
  {path: 'audit', component: EvidenceAuditPage, canActivate: [roleGuard],
    data: {roles: auditors, moduleAccess: 'evidence'}, title: 'Auditoría de evidencias'}
];
