import type { Observable } from 'rxjs';

/** 联想候选项（服务端已按相关度排好序） */
export interface SecurityOption {
  /** 规范代码（`sh.600000`） */
  code: string;
  /** 名称 */
  name: string;
  /** 类型（落库枚举名） */
  type: string;
  /** 交易所（落库枚举名） */
  market: string;
}

/**
 * 联想取数函数
 *
 * 注：由宿主提供，本目录不 import 任何 `routes` 的服务 —— 否则 shared 会反向依赖 routes。
 * 本项目在 `routes/data/routes.ts` 用 `DataService.suggest` 注入
 */
export type SecuritySuggestFetch = (keyword: string) => Observable<SecurityOption[]>;
