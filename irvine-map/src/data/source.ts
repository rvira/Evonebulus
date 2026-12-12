/**
 * 前端唯一的数据入口。
 * 现在指向本地模拟数据；接入后端时，写一个实现 DataSource 的模块（比如用 fetch 调后端），
 * 然后把下面这一行换掉即可，组件代码不用改。
 */
import { mockDataSource } from './mock';
import type { DataSource } from './types';

export const dataSource: DataSource = mockDataSource;

export type * from './types';
