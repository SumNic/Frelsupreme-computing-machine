import type { TUserDetails } from '@/shared/types/user.types';

export type Productivity = TUserDetails['eff_typ'];
export type SourceType = NonNullable<TUserDetails['data']>['sourceType'];

export type CategoryNode = {
  id: string;
  name: string;
  color: string;
  productivity: Productivity;
  children: CategoryNode[];
};

export type Rule = {
  id: string;
  name: string;
  pattern: string;
  categoryId: string;
  productivity: Productivity;
  sourceType: SourceType;
};

export type RuleDraft = Omit<Rule, 'id'> & { id?: string };
