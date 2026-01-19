'use client';

import { useMemo, useState, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import RuleModal from './RuleModal';
import CategoryEditorModal from './CategoryEditorModal';
import { useUserStore } from '@/shared/store/user.store';
import { showAlert } from '@/shared/utils';
import styles from './Categorization.module.css';

/**
 * Категоризация: показывает 2 аккордеона (Sites, Programs) с правилами,
 * кнопка Add rule открывает RuleModal (create), клик по правилу — edit modal.
 * Правила сохраняются в u_details пользователя через Ibronevik API.
 */

const defaultCategories = [
  { id: 'work', name: 'Work', color: '#10b981', productivity: 'productive', children: [] },
  { id: 'media', name: 'Media', color: '#f97316', productivity: 'neutral', children: [] },
];

// Конвертация u_details в формат правил для UI
const convertDetailsToRules = (details) => {
  if (!details || !Array.isArray(details)) return [];
  
  return details.map((detail, index) => {
    const isProgram = detail.rule?.regex?.includes('|') && !detail.rule?.regex?.includes('.com');
    return {
      id: `r_${index}`,
      name: detail.name?.[detail.name.length - 1] || 'Unnamed',
      pattern: detail.rule?.regex || '',
      categoryId: detail.name?.[0]?.toLowerCase() || 'uncategorized',
      productivity: detail.eff_typ || 'neutral',
      sourceType: isProgram ? 'program' : 'site',
    };
  });
};

// Конвертация правил UI в формат u_details
// Формат должен точно соответствовать структуре TUserDetails из DETAILS
const convertRulesToDetails = (rules) => {
  return rules.map(rule => {
    // Базовый объект категории
    const detail = {
      name: [rule.name || 'Unnamed'],
      eff_typ: rule.productivity || 'neutral',
    };
    
    // Обработка rule - формат должен точно соответствовать DETAILS
    const ruleType = rule.pattern && rule.pattern.trim() ? 'regex' : 'none'
    detail.operator = ruleType // API может требовать operator на верхнем уровне
    
    if (rule.pattern && rule.pattern.trim()) {
      // Если есть паттерн, создаем regex правило
      detail.rule = {
        type: 'regex',
        operator: 'regex', // API требует поле operator
        regex: rule.pattern.trim(),
      };
      // Добавляем ignore_case если нужно (можно добавить в UI позже)
      // detail.rule.ignore_case = true;
    } else {
      // Если паттерна нет, используем type: 'none' (как в DETAILS для Media)
      detail.rule = {
        type: 'none',
        operator: 'none', // API требует поле operator
      };
    }
    
    // Добавляем data с цветом (обязательно для API, как в DETAILS)
    detail.data = {
      color: rule.productivity === 'productive' ? '#0F0' : rule.productivity === 'distracting' ? '#F33' : '#CCC',
    };
    
    // Можно добавить score если нужно (как в DETAILS)
    // detail.data.score = 10;
    
    return detail;
  }).filter(detail => {
    // Фильтруем невалидные категории
    return detail && 
           Array.isArray(detail.name) && 
           detail.name.length > 0 && 
           detail.name[0] && 
           detail.rule && 
           typeof detail.rule === 'object' &&
           detail.rule.type &&
           detail.eff_typ &&
           ['productive', 'neutral', 'distracting'].includes(detail.eff_typ);
  });
};

export default function Categorization() {
  const t = useTranslations('categories');

  const userStore = useUserStore(state => state.user);
  const saveCategories = useUserStore(state => state.saveCategories);
  const deleteCategoryFromAPI = useUserStore(state => state.deleteCategory);
  const clearCategories = useUserStore(state => state.clearCategories);
  const getUser = useUserStore(state => state.getUser);

  const [categories, setCategories] = useState(defaultCategories);
  const [rules, setRules] = useState([]);
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // Извлекаем категории из u_details (может быть объектом с полем categories или массивом)
  const userDetails = useMemo(() => {
    if (!userStore?.u_details) return null;
    
    // Если u_details - это объект с полем categories
    if (typeof userStore.u_details === 'object' && !Array.isArray(userStore.u_details) && 'categories' in userStore.u_details) {
      const categories = userStore.u_details.categories;
      if (Array.isArray(categories)) {
        return categories;
      }
      // Если categories - это объект с числовыми ключами, преобразуем в массив
      if (typeof categories === 'object' && categories !== null) {
        return Object.values(categories);
      }
      return null;
    }
    
    // Если u_details - это массив категорий
    if (Array.isArray(userStore.u_details)) {
      return userStore.u_details;
    }
    
    return null;
  }, [userStore?.u_details]);

  // Загружаем правила из u_details при монтировании и при изменении
  useEffect(() => {
    // Загружаем данные с сервера при монтировании компонента
    if (!userStore?.u_id) {
      console.log('[Categorization] u_id отсутствует, загружаем пользователя...');
      getUser().catch(err => {
        console.error('[Categorization] Ошибка при загрузке пользователя:', err);
      });
      return;
    }

    if (userDetails && Array.isArray(userDetails) && userDetails.length > 0) {
      const newRules = convertDetailsToRules(userDetails);
      console.log('[Categorization] Загружены правила из userDetails (с сервера):', newRules.length);
      setRules(newRules);
      setHasChanges(false); // Сбрасываем флаг изменений при загрузке из API
    } else if (!userDetails || (Array.isArray(userDetails) && userDetails.length === 0)) {
      // Если категорий нет, очищаем правила
      console.log('[Categorization] Категории отсутствуют, очищаем правила');
      setRules([]);
      setHasChanges(false);
    }
  }, [userDetails, userStore?.u_id, getUser]);

  // Сохранение изменений в Ibronevik
  const handleSaveChanges = useCallback(async () => {
    setIsSaving(true);
    try {
      const details = convertRulesToDetails(rules);
      console.log('[Categorization] Конвертированные детали:', details);
      console.log('[Categorization] Количество деталей:', details.length);
      
      if (details.length === 0) {
        showAlert({ text: ['Нет правил для сохранения. Добавьте хотя бы одно правило.'], textBtn: 'OK' }, 3000);
        return;
      }
      
      await saveCategories(details);
      setHasChanges(false);
      showAlert({ text: [t('savedSuccessfully')], textBtn: 'OK' }, 2000);
    } catch (err) {
      console.error('[Categorization] Ошибка при сохранении:', err);
      const errorMessage = err?.message || t('saveFailed');
      showAlert({ text: [errorMessage], textBtn: 'OK' }, 3000);
    } finally {
      setIsSaving(false);
    }
  }, [rules, saveCategories, t]);

  const [openSites, setOpenSites] = useState(true);
  const [openPrograms, setOpenPrograms] = useState(false);

  const [search, setSearch] = useState('');
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);

  const [categoryEditorOpen, setCategoryEditorOpen] = useState(false);

  // helpers for category operations (simple)
  const findCategory = (id) => {
    const stack = [...categories];
    while (stack.length) {
      const n = stack.shift();
      if (n.id === id) return n;
      if (n.children && n.children.length) stack.push(...n.children);
    }
    return null;
  };

  const updateCategory = (updated) => {
    const walk = (list) => list.map((n) => {
      if (n.id === updated.id) return { ...n, ...updated };
      if (n.children) return { ...n, children: walk(n.children) };
      return n;
    });
    setCategories((prev) => walk(prev));
  };

  const addCategory = (parentId, node) => {
    node.id = node.id || `c_${Date.now()}`;
    if (!parentId) {
      setCategories((prev) => [...prev, node]);
      return;
    }
    const walk = (list) => list.map((n) => {
      if (n.id === parentId) return { ...n, children: [...(n.children||[]), node] };
      if (n.children) return { ...n, children: walk(n.children) };
      return n;
    });
    setCategories((prev) => walk(prev));
  };

  const deleteCategoryLocal = (id) => {
    const walk = (list) => list
      .filter((n) => n.id !== id)
      .map((n) => n.children ? { ...n, children: walk(n.children) } : n);
    setCategories((prev) => walk(prev));
  };

  const saveRule = (rule) => {
    if (rule.id) {
      setRules((prev) => prev.map((r) => r.id === rule.id ? { ...rule } : r));
    } else {
      rule.id = `r_${Date.now()}`;
      setRules((prev) => [rule, ...prev]);
    }
    setHasChanges(true);
    setRuleModalOpen(false);
    setEditingRule(null);
  };

  const removeRule = async (id) => {
    if (!confirm(t('deleteRuleConfirm'))) return;
    
    // Находим индекс правила в массиве (соответствует индексу в userDetails)
    const ruleIndex = rules.findIndex((r) => r.id === id);
    if (ruleIndex === -1) {
      console.warn('[Categorization] Правило не найдено для удаления:', id);
      return;
    }
    
    try {
      setIsSaving(true);
      // Удаляем категорию через API по индексу
      // deleteCategoryFromAPI вызовет getUser() после удаления, что обновит userDetails
      // useEffect автоматически обновит rules при изменении userDetails
      await deleteCategoryFromAPI(ruleIndex);
      
    setRuleModalOpen(false);
    setEditingRule(null);
      
      showAlert({ text: [t('deletedSuccessfully') || 'Категория успешно удалена'] }, 2000);
    } catch (err) {
      console.error('[Categorization] Ошибка при удалении категории:', err);
      const errorMessage = err?.message || t('deleteFailed') || 'Ошибка при удалении';
      showAlert({ text: [errorMessage], textBtn: 'OK' }, 3000);
    } finally {
      setIsSaving(false);
    }
  };

  // filtered lists
  const sitesRules = useMemo(() => rules.filter((r) => r.sourceType === 'site'
    && ((r.name || '').toLowerCase().includes(search.toLowerCase()) || (r.pattern || '').toLowerCase().includes(search.toLowerCase()))
  ), [rules, search]);

  const programsRules = useMemo(() => rules.filter((r) => r.sourceType === 'program'
    && ((r.name || '').toLowerCase().includes(search.toLowerCase()) || (r.pattern || '').toLowerCase().includes(search.toLowerCase()))
  ), [rules, search]);

  return (
    <div className={styles.container}>
      <div className={styles.headerRow}>
        <div>
          <h3>{t('title')}</h3>
          <p className={styles.subtitle}>{t('subtitle')}</p>
        </div>

        <div className={styles.controls}>
          <input
            className={styles.search}
            placeholder={t('searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={t('searchPlaceholder')}
          />
          <button className={styles.addBtn} onClick={() => { setEditingRule(null); setRuleModalOpen(true); }}>{t('addRule')}</button>
          {rules.length > 0 && (
            <button 
              className={styles.clearBtn} 
              onClick={async () => {
                const confirmText = t('clearCategoriesConfirm') || 'Очистить все категории?';
                if (!confirm(confirmText)) return;
                try {
                  setIsSaving(true);
                  await clearCategories();
                  setRules([]);
                  setHasChanges(false);
                  showAlert({ text: [t('clearedSuccessfully') || 'Все категории успешно очищены'] }, 2000);
                } catch (err) {
                  console.error('[Categorization] Ошибка при очистке категорий:', err);
                  const errorMessage = err?.message || t('clearFailed') || 'Ошибка при очистке';
                  showAlert({ text: [errorMessage], textBtn: 'OK' }, 3000);
                } finally {
                  setIsSaving(false);
                }
              }}
              disabled={isSaving}
            >
              {t('clearAll') || 'Очистить все'}
            </button>
          )}
          {hasChanges && (
            <button 
              className={styles.saveBtn} 
              onClick={handleSaveChanges}
              disabled={isSaving}
            >
              {isSaving ? t('saving') : t('save')}
            </button>
          )}
        </div>
      </div>

      <div className={styles.rulesArea}>
        {/* Sites accordion */}
        <div className={styles.accordion}>
          <button
            className={styles.accordionHeader}
            onClick={() => setOpenSites((s) => !s)}
            aria-expanded={openSites}
            aria-controls="sites-accordion"
          >
            <span>{t('sites')}</span>
            <span className={styles.count}>{sitesRules.length}</span>
            <span className={styles.chev}>{openSites ? '▾' : '▸'}</span>
          </button>

          {openSites && (
            <div className={styles.accordionBody} id="sites-accordion">
              {sitesRules.length === 0 ? <div className={styles.empty}>{t('noSiteRules')}</div> : sitesRules.map((r) => (
                <div
                  key={r.id}
                  className={styles.ruleRow}
                  onClick={() => { setEditingRule(r); setRuleModalOpen(true); }}
                  role="button"
                  tabIndex={0}
                >
                  <div className={styles.ruleInfo}>
                    <div className={styles.ruleName}>{r.name}</div>
                    <div className={styles.rulePattern}>{r.pattern}</div>
                  </div>
                  <div className={styles.ruleMeta}>
                    <div className={styles.prod}>{t(`productivity.${r.productivity}`)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Programs accordion */}
        <div className={styles.accordion}>
          <button
            className={styles.accordionHeader}
            onClick={() => setOpenPrograms((s) => !s)}
            aria-expanded={openPrograms}
            aria-controls="programs-accordion"
          >
            <span>{t('programs')}</span>
            <span className={styles.count}>{programsRules.length}</span>
            <span className={styles.chev}>{openPrograms ? '▾' : '▸'}</span>
          </button>

          {openPrograms && (
            <div className={styles.accordionBody} id="programs-accordion">
              {programsRules.length === 0 ? <div className={styles.empty}>{t('noProgramRules')}</div> : programsRules.map((r) => (
                <div
                  key={r.id}
                  className={styles.ruleRow}
                  onClick={() => { setEditingRule(r); setRuleModalOpen(true); }}
                  role="button"
                  tabIndex={0}
                >
                  <div className={styles.ruleInfo}>
                    <div className={styles.ruleName}>{r.name}</div>
                    <div className={styles.rulePattern}>{r.pattern}</div>
                  </div>
                  <div className={styles.ruleMeta}>
                    <div className={styles.prod}>{t(`productivity.${r.productivity}`)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {ruleModalOpen && (
        <RuleModal
          initial={editingRule}
          categories={categories}
          onSave={saveRule}
          onDelete={removeRule}
          onClose={() => { setRuleModalOpen(false); setEditingRule(null); }}
          onOpenCategoryEditor={() => setCategoryEditorOpen(true)}
        />
      )}

      {categoryEditorOpen && (
        <CategoryEditorModal
          categories={categories}
          onClose={() => setCategoryEditorOpen(false)}
          onUpdateCategory={updateCategory}
          onAddCategory={addCategory}
          onDeleteCategory={(id) => {
            if (!confirm(t('deleteCategoryConfirm'))) return;
            deleteCategoryLocal(id);
          }}
        />
      )}
    </div>
  );
}
