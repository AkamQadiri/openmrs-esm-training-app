import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  DataTable,
  DataTableSkeleton,
  IconButton,
  Search,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  TableSelectAll,
  TableSelectRow,
  Tag,
} from '@carbon/react';
import { isDesktop, PageHeader, showSnackbar, TrashCanIcon, useDebounce, useLayoutType } from '@openmrs/esm-framework';
import {
  CoursesPictogram,
  InlineNotification,
  pageSizes,
  PageTitle,
  ResultCount,
  SectionCard,
  TablePagination,
  useReportResultCount,
} from '../components';
import {
  retireStudentMetadata,
  type StudentMetadata,
  useRevalidateStudentMetadata,
  useStudentMetadata,
} from '../resources/student-metadata.resource';
import { showConfirmModal } from '../utils/confirm';
import { formatOptionalDate, getErrorMessage, isolate, settleWithLimit } from '../utils/helpers';
import styles from './student-metadata.scss';

/** The selected concepts and forms, by uuid, with their names for the messages. */
type Selection = Record<string, string>;

/**
 * The concepts and forms students created in exercises, so that course managers can retire the practice ones that
 * would otherwise show up in the concept dictionary and the form list.
 */
const StudentMetadataPage: React.FC = () => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query);
  const [pageSize, setPageSize] = useState(pageSizes[0]);
  const [resultCount, setResultCount] = useState<number | null>(null);
  const [selection, setSelection] = useState<Selection>({});
  const [isRetiring, setIsRetiring] = useState(false);
  const revalidate = useRevalidateStudentMetadata();
  const title = t('studentConceptsAndForms', 'Student concepts and forms');
  const selectedCount = Object.keys(selection).length;

  const retire = (items: Selection) => {
    const uuids = Object.keys(items);
    showConfirmModal({
      title:
        uuids.length === 1
          ? t('retireMetadataQuestion', 'Retire {{name}}?', {
              name: isolate(items[uuids[0]]),
              interpolation: { escapeValue: false },
            })
          : t('retireSelectedMetadataQuestion', 'Retire {{count}} concepts and forms?', {
              count: uuids.length,
              defaultValue_one: 'Retire {{count}} concept or form?',
            }),
      explanation: t(
        'retireMetadataExplanation',
        'Retired concepts and forms no longer show up when concepts or forms are chosen. Data already recorded with them stays, and an administrator can unretire them.',
      ),
      confirmLabel: t('retire', 'Retire'),
      onConfirm: async () => {
        setIsRetiring(true);
        const results = await settleWithLimit(uuids, 4, retireStudentMetadata);
        const failed = uuids.filter((_, index) => results[index].status === 'rejected');
        const retiredCount = uuids.length - failed.length;
        if (retiredCount > 0) {
          showSnackbar({
            kind: 'success',
            isLowContrast: true,
            title: t('metadataRetired', '{{count}} retired', { count: retiredCount }),
          });
        }
        failed.forEach((uuid) => {
          const { reason } = results[uuids.indexOf(uuid)] as PromiseRejectedResult;
          showSnackbar({
            kind: 'error',
            title: t('metadataNotRetired', '{{name}} could not be retired', {
              name: isolate(items[uuid]),
              interpolation: { escapeValue: false },
            }),
            subtitle: getErrorMessage(t, reason),
          });
        });
        // The ones that failed stay selected, to be tried again.
        setSelection((current) =>
          Object.fromEntries(
            Object.entries(current).filter(([uuid]) => !uuids.includes(uuid) || failed.includes(uuid)),
          ),
        );
        revalidate();
        setIsRetiring(false);
      },
    });
  };

  return (
    <div className={styles.container}>
      <PageHeader
        className={styles.header}
        title={<PageTitle>{title}</PageTitle>}
        illustration={<CoursesPictogram />}
      />
      <SectionCard>
        <p className={styles.description}>
          {t(
            'studentConceptsAndFormsDescription',
            'Concepts and forms that students named in their answers to concept and form exercises. Retire the practice ones so that they stay out of the concept dictionary and form lists.',
          )}
        </p>
        <div className={styles.toolbar}>
          <Search
            closeButtonLabelText={t('clearSearchInput', 'Clear search input')}
            labelText={t('searchStudentMetadata', 'Search by name, student, exercise or course')}
            placeholder={t('searchStudentMetadata', 'Search by name, student, exercise or course')}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSelection({});
            }}
          />
          <Button
            kind="danger--tertiary"
            disabled={selectedCount === 0 || isRetiring}
            onClick={() => retire(selection)}
          >
            {t('retireSelected', 'Retire selected ({{count}})', { count: selectedCount })}
          </Button>
        </div>
        <ResultCount count={resultCount} />
        {/* A new search starts on the first page. */}
        <StudentMetadataTable
          key={debouncedQuery}
          query={debouncedQuery}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          onResultCount={setResultCount}
          title={title}
          selection={selection}
          onSelectionChange={setSelection}
          isRetiring={isRetiring}
          onRetire={(item) => retire({ [item.uuid]: item.name })}
        />
      </SectionCard>
    </div>
  );
};

interface StudentMetadataTableProps {
  query: string;
  pageSize: number;
  onPageSizeChange: (pageSize: number) => void;
  /** Gets the number of results once they are known, and null while they load or failed to. */
  onResultCount: (count: number | null) => void;
  title: string;
  selection: Selection;
  onSelectionChange: (selection: Selection) => void;
  isRetiring: boolean;
  onRetire: (item: StudentMetadata) => void;
}

const StudentMetadataTable: React.FC<StudentMetadataTableProps> = ({
  query,
  pageSize,
  onPageSizeChange,
  onResultCount,
  title,
  selection,
  onSelectionChange,
  isRetiring,
  onRetire,
}) => {
  const { t } = useTranslation();
  const layout = useLayoutType();
  const { metadata, totalCount, currentPage, goTo, isLoading, error } = useStudentMetadata(query, pageSize);
  useReportResultCount(onResultCount, { totalCount, isLoading, isEmpty: metadata.length === 0, error });

  // Another page keeps the table, and with it the focus on the pagination, until it arrives.
  if (isLoading && metadata.length === 0) {
    return <DataTableSkeleton role="progressbar" showHeader={false} showToolbar={false} />;
  }
  if (error) {
    return (
      <InlineNotification
        kind="error"
        lowContrast
        hideCloseButton
        title={t('errorLoadingStudentMetadata', 'The student concepts and forms could not be loaded')}
        subtitle={getErrorMessage(t, error)}
      />
    );
  }
  if (totalCount === 0) {
    return (
      <p className={styles.empty}>
        {query
          ? t('noMatches', 'Nothing matches the search')
          : t('noStudentMetadata', 'Students have not created any concepts or forms yet')}
      </p>
    );
  }

  const selectable = metadata.filter((item) => !item.retired);
  const selectedOnPage = selectable.filter((item) => selection[item.uuid] !== undefined);
  const select = (items: Array<StudentMetadata>, selected: boolean) => {
    const next = { ...selection };
    items.forEach((item) => {
      if (selected) {
        next[item.uuid] = item.name;
      } else {
        delete next[item.uuid];
      }
    });
    onSelectionChange(next);
  };

  const headers = [
    { key: 'name', header: t('name', 'Name') },
    { key: 'student', header: t('student', 'Student') },
    { key: 'exercise', header: t('exercise', 'Exercise') },
    { key: 'course', header: t('course', 'Course') },
    { key: 'dateSubmitted', header: t('submitted', 'Submitted') },
    { key: 'action', header: t('actions', 'Actions') },
  ];
  // The type and the retired state are tags beside the name, and the action an icon, so that the table fits beside
  // the side menu in languages with long words.
  const rows = metadata.map((item) => ({
    id: item.uuid,
    name: (
      <span className={styles.name}>
        {item.name}
        <Tag type="cool-gray" size="sm">
          {item.type === 'CONCEPT' ? t('concept', 'Concept') : t('form', 'Form')}
        </Tag>
        {item.retired && (
          <Tag type="warm-gray" size="sm">
            {t('retired', 'Retired')}
          </Tag>
        )}
      </span>
    ),
    student: item.studentName,
    exercise: item.exerciseName,
    course: item.courseName,
    dateSubmitted: formatOptionalDate(item.dateSubmitted),
    action: item.retired ? null : (
      <IconButton
        kind="ghost"
        size="sm"
        // Placed on the screen rather than in the table, whose scrolling area would cut it off.
        autoAlign
        label={t('retireItem', 'Retire: {{name}}', { name: item.name, interpolation: { escapeValue: false } })}
        disabled={isRetiring}
        onClick={() => onRetire(item)}
      >
        <TrashCanIcon size={16} />
      </IconButton>
    ),
  }));
  const itemsByUuid = new Map(metadata.map((item) => [item.uuid, item]));

  return (
    <>
      <DataTable rows={rows} headers={headers} size={isDesktop(layout) ? 'sm' : 'lg'} useZebraStyles>
        {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
          <TableContainer className={styles.tableContainer}>
            <Table {...getTableProps()} aria-label={title}>
              <TableHead>
                <TableRow>
                  <TableSelectAll
                    id="select-all-student-metadata"
                    name="select-all-student-metadata"
                    ariaLabel={t('selectAllOnPage', 'Select all on this page')}
                    checked={selectable.length > 0 && selectedOnPage.length === selectable.length}
                    indeterminate={selectedOnPage.length > 0 && selectedOnPage.length < selectable.length}
                    disabled={selectable.length === 0}
                    onSelect={() => select(selectable, selectedOnPage.length < selectable.length)}
                  />
                  {headers.map((header) => (
                    <TableHeader {...getHeaderProps({ header })} key={header.key}>
                      {header.key === 'action' ? (
                        <span className="cds--visually-hidden">{header.header}</span>
                      ) : (
                        header.header
                      )}
                    </TableHeader>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => {
                  const item = itemsByUuid.get(row.id);
                  return (
                    <TableRow {...getRowProps({ row })} key={row.id}>
                      <TableSelectRow
                        id={`select-${row.id}`}
                        name={`select-${row.id}`}
                        ariaLabel={t('selectItem', 'Select {{name}}', {
                          name: item.name,
                          interpolation: { escapeValue: false },
                        })}
                        checked={selection[row.id] !== undefined}
                        disabled={item.retired}
                        onSelect={() => select([item], selection[row.id] === undefined)}
                      />
                      {row.cells.map((cell) => (
                        <TableCell key={cell.id}>{cell.value}</TableCell>
                      ))}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DataTable>
      <TablePagination
        page={currentPage}
        pageSize={pageSize}
        totalItems={totalCount}
        onChange={(change) => {
          onPageSizeChange(change.pageSize);
          goTo(change.page);
        }}
      />
    </>
  );
};

export default StudentMetadataPage;
