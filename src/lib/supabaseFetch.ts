type QueryResult<T> = {
  data: T[] | null;
  error: { message?: string } | null;
};

export const fetchAllRows = async <T>(
  queryFactory: (from: number, to: number) => PromiseLike<QueryResult<T>>,
  pageSize = 1000,
): Promise<T[]> => {
  const rows: T[] = [];
  let from = 0;

  while (true) {
    const to = from + pageSize - 1;
    const { data, error } = await queryFactory(from, to);

    if (error) {
      console.error("Veri yüklenemedi:", error.message ?? error);
      return rows;
    }

    const page = data ?? [];
    rows.push(...page);

    if (page.length < pageSize) break;
    from += pageSize;
  }

  return rows;
};