import {Routes} from '@angular/router';
import {ModelEditorPage} from './pages/model-editor.page';
import {ModelHistoryPage} from './pages/model-history.page';
import {ModelComparePage} from './pages/model-compare.page';
import {ModelAuditPage} from './pages/model-audit.page';
export const MODEL_ROUTES:Routes=[
  {path:'',component:ModelEditorPage,title:'Modelo de evaluación'},
  {path:'history',component:ModelHistoryPage,title:'Historial de versiones'},
  {path:'compare',component:ModelComparePage,title:'Comparar versiones'},
  {path:'audit',component:ModelAuditPage,title:'Auditoría de modelos'}
];
