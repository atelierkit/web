import type { AccountRow, RelationRow, StudentPayload, StudentRow } from './student.service';

/** 建档 / 编辑表单取值 */
export interface StudentForm {
  /** 姓名 */
  name: string;
  /** 年级 */
  grade: string;
}

/** 学生档案行：档案 + 登录账号信息 */
export interface StudentAccountRow extends StudentRow {
  /** 登录名，未绑定为空串 */
  accountUsername: string;
  /** 账号昵称，未绑定为空串 */
  accountName: string;
}

/** 家长关联行：关联 + 家长账号信息 */
export interface StudentRelationRow extends RelationRow {
  /** 家长登录名，账号已删时为空串 */
  parentUsername: string;
  /** 家长昵称，账号已删时为空串 */
  parentName: string;
}

/**
 * 是否学生角色账号
 *
 * @param account 登录账号
 * @returns 是否具备 student 角色
 */
export function isStudentAccount(account: AccountRow): boolean {
  return (account.roles ?? []).includes('student');
}

/**
 * 组装列表行
 *
 * @param students 学生档案
 * @param accounts 登录账号
 * @returns 带账号名的行
 */
export function buildStudentRows(
  students: StudentRow[],
  accounts: AccountRow[],
): StudentAccountRow[] {
  /** 账号索引 */
  const index = new Map(accounts.map((item) => [item.id, item]));
  return students.map((student) => {
    const account = student.accountUserId === null ? undefined : index.get(student.accountUserId);
    return {
      ...student,
      accountUsername: account?.username ?? '',
      accountName: account?.name ?? '',
    };
  });
}

/**
 * 某账号当前绑定的学生
 *
 * @param accountId 账号ID
 * @param students 学生档案
 * @returns 绑定的学生，未绑定返回 null
 */
export function boundStudentOf(accountId: number, students: StudentRow[]): StudentRow | null {
  return students.find((item) => item.accountUserId === accountId) ?? null;
}

/**
 * 可绑定到指定学生的账号候选
 *
 * 规则：具备 `student` 角色；且未绑定任何档案，或已绑定当前学生（幂等重绑）。
 *
 * @param accounts 全部账号
 * @param students 全部学生档案
 * @param studentId 目标学生ID
 * @returns 候选账号
 */
export function bindableAccounts(
  accounts: AccountRow[],
  students: StudentRow[],
  studentId: number,
): AccountRow[] {
  return accounts.filter((account) => {
    if (!isStudentAccount(account)) {
      return false;
    }
    const bound = boundStudentOf(account.id, students);
    return bound === null || bound.id === studentId;
  });
}

/**
 * 账号在下拉里的显示文本
 *
 * @param account 账号
 * @param students 学生档案（用于标注当前绑定）
 * @param studentId 目标学生ID
 * @returns 形如 `stu1（戚泽然）`，已绑定当前学生时追加标注
 */
export function accountLabel(
  account: AccountRow,
  students: StudentRow[],
  studentId: number,
): string {
  const base =
    account.name && account.name !== account.username
      ? `${account.username}（${account.name}）`
      : account.username;
  const bound = boundStudentOf(account.id, students);
  return bound?.id === studentId ? `${base} · 当前已绑定` : base;
}

/**
 * 列表里「登录账号」列的文本
 *
 * @param row 学生行
 * @returns 登录名，未绑定显示「未绑定」
 */
export function accountText(row: StudentAccountRow): string {
  return row.accountUsername || '未绑定';
}

/**
 * 学生档案转表单初值
 *
 * @param row 学生档案，null 表示新建
 * @returns 表单初值
 */
export function studentFormOf(row: StudentRow | null): StudentForm {
  return { name: row?.name ?? '', grade: row?.grade ?? '' };
}

/**
 * 表单校验
 *
 * 注：`sf` 的 `required` 不拦纯空格，这里补一道 —— 学生姓名是列表与复习页的主要标识，
 * 允许空白等于允许一条“无名”档案。
 *
 * @param form 表单取值
 * @returns 错误文案，通过时返回 null
 */
export function checkStudentForm(form: StudentForm): string | null {
  const name = (form.name ?? '').trim();
  if (!name) {
    return '请填写学生姓名';
  }
  if (name.length > 50) {
    return '姓名不能超过 50 字';
  }
  if ((form.grade ?? '').trim().length > 50) {
    return '年级不能超过 50 字';
  }
  return null;
}

/**
 * 表单转提交内容
 *
 * @param form 表单取值
 * @returns 提交内容（两端去空白）
 */
export function buildStudentPayload(form: StudentForm): StudentPayload {
  return {
    name: (form.name ?? '').trim(),
    grade: (form.grade ?? '').trim(),
  };
}

/**
 * 是否家长角色账号
 *
 * @param account 登录账号
 * @returns 是否具备 parent 角色
 */
export function isParentAccount(account: AccountRow): boolean {
  return (account.roles ?? []).includes('parent');
}

/**
 * 只保留仍生效的关联
 *
 * 注：后端返回全部关联（含 revoked 历史行），列表与「是否已关联」的判定都只认 active，
 * 否则解除过的家长会一直显示在名单里、且无法再次关联。
 *
 * @param relations 全部关联
 * @returns 生效中的关联
 */
export function activeRelationsOf(relations: RelationRow[]): RelationRow[] {
  return relations.filter((item) => item.status === 'active');
}

/**
 * 关联行补上家长账号名
 *
 * @param relations 全部关联（本函数内部只取 active）
 * @param accounts 全部账号
 * @returns 带账号名的关联行
 */
export function buildRelationRows(
  relations: RelationRow[],
  accounts: AccountRow[],
): StudentRelationRow[] {
  /** 账号索引 */
  const index = new Map(accounts.map((item) => [item.id, item]));
  return activeRelationsOf(relations).map((relation) => {
    /** 家长账号，注：账号被删时取不到 */
    const account = index.get(relation.userId);
    return {
      ...relation,
      parentUsername: account?.username ?? '',
      parentName: account?.name ?? '',
    };
  });
}

/**
 * 可关联到指定学生的家长候选
 *
 * 规则：具备 `parent` 角色；且当前没有生效中的关联（解除过的可以重新关联）。
 *
 * @param accounts 全部账号
 * @param relations 该学生的全部关联
 * @returns 候选账号
 */
export function relationCandidates(accounts: AccountRow[], relations: RelationRow[]): AccountRow[] {
  /** 已关联的账号ID */
  const related = new Set(activeRelationsOf(relations).map((item) => item.userId));
  return accounts.filter((account) => isParentAccount(account) && !related.has(account.id));
}

/**
 * 关联行的显示文本
 *
 * 注：只依赖「账号ID + 账号名」三个字段，因此解除弹窗里的临时行也能复用。
 *
 * @param row 关联行（或任何带 userId / parentUsername / parentName 的行）
 * @returns 形如 `wife（妈妈）`；账号已删时退回 `账号 #12`
 */
export function relationText(row: {
  userId: number;
  parentUsername: string;
  parentName: string;
}): string {
  if (!row.parentUsername) {
    return `账号 #${row.userId}`;
  }
  return row.parentName && row.parentName !== row.parentUsername
    ? `${row.parentUsername}（${row.parentName}）`
    : row.parentUsername;
}
