import { useEffect, useState } from 'react';
import { fetchEmployees, getEmployeeErrorMessage } from '../api/adminEmployeeApi';

export default function useEmployeeDirectory({ page, pageSize, keyword, tab, refreshKey }) {
  const queryKey = JSON.stringify([page, pageSize, keyword, tab, refreshKey]);
  const [state, setState] = useState({ queryKey: '', result: null, error: '' });

  useEffect(() => {
    let isCurrent = true;

    fetchEmployees({ page: page - 1, size: pageSize, keyword, tab })
      .then((response) => {
        if (isCurrent) setState({ queryKey, result: response, error: '' });
      })
      .catch(async (requestError) => {
        const message = await getEmployeeErrorMessage(requestError);
        if (isCurrent) setState({ queryKey, result: null, error: message });
      });

    return () => { isCurrent = false; };
  }, [page, pageSize, keyword, tab, refreshKey, queryKey]);

  const isCurrentResult = state.queryKey === queryKey;
  const result = isCurrentResult ? state.result : null;

  return {
    employees: result?.page?.content ?? [],
    totalElements: result?.page?.totalElements ?? 0,
    totalPages: result?.page?.totalPages ?? 1,
    counts: result?.tabCounts ?? { all: 0, working: 0, resigned: 0, disabled: 0 },
    isLoading: !isCurrentResult,
    error: isCurrentResult ? state.error : '',
  };
}
