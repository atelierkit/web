import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/**
 * 学生端根组件
 *
 * 注：刻意不引 ng-alain 的 layout 与 `@delon/theme` 的后台主题 —— 学生端只有单列内容流，
 * 引进来会把 640 KB 量级的后台样式带到学生浏览器上。约定见
 * `teach-project-plan-2026-11-27.md` §7.2（双应用）与 §7.3（桌面优先、手机端预留）。
 */
@Component({
  selector: 'stu-root',
  template: `<router-outlet />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet],
})
export class App {}
