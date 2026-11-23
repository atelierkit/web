import type { SFWidgetProvideConfig } from '@delon/form';
// import { withCascaderWidget } from '@delon/form/widgets/cascader';

import { AtWidget } from './at/at.widget';
import { PrivateKeyWidget } from './private-key/private-key.widget';
import { SecuritySuggestWidget } from './security-suggest/security-suggest.widget';
import { TestWidget } from './test/test.widget';

// 证券联想：组件给普通页面用（K 线页的「证券代码」栏），小部件给动态表单用
export { DataSecuritySuggestComponent } from './security-suggest/security-suggest.component';
export { SECURITY_SUGGEST_FETCH } from './security-suggest/security-suggest.store';
export type {
  SecurityOption,
  SecuritySuggestFetch,
} from './security-suggest/security-suggest.types';

export const SF_WIDGETS: SFWidgetProvideConfig[] = [
  // 时间戳只读展示，注：`ui: { $字段: { widget: 'at' } }`，单位由 schema 的 timestamp 指定
  { KEY: AtWidget.KEY, type: AtWidget },
  // 私钥录入：选本地文件为主、手动粘贴兜底，注：`ui: { $privateKey: { widget: 'privateKey' } }`
  { KEY: PrivateKeyWidget.KEY, type: PrivateKeyWidget },
  // 证券代码联想，注：`ui: { $keyword: { widget: 'securitySuggest' } }`；取数入口须由路由提供 `SECURITY_SUGGEST_FETCH`
  { KEY: SecuritySuggestWidget.KEY, type: SecuritySuggestWidget },
  { KEY: TestWidget.KEY, type: TestWidget },
  // Non-built-in widget registration method
  // withCascaderWidget()
];
