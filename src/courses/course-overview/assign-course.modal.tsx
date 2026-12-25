import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  DismissibleTag,
  ModalBody,
  ModalFooter,
  ModalHeader,
  RadioButton,
  RadioButtonGroup,
  Search,
  Select,
  SelectItem,
  Stack,
} from '@carbon/react';
import { getCoreTranslation, showSnackbar, useDebounce } from '@openmrs/esm-framework';
import { DueDatePicker, InlineLoading, InlineNotification, ResourceComboBox } from '../../components';
import { STUDENT_ROLE_UUID } from '../../constants/roles';
import { assignCourse } from '../../resources/enrollment.resource';
import { useAllLocations, useRoles, useUserSearch } from '../../resources/user.resource';
import { type NamedResource, type UserWithPerson } from '../../types';
import { getErrorMessage, getNameWithUsername, isolate, isPastDay, toDateString } from '../../utils/helpers';
import { useModalHeaderRef } from '../../utils/modal';
import styles from './assign-course.scss';

type Target = 'users' | 'role' | 'location';

interface AssignCourseModalProps {
  courseUuid: string;
  courseName: string;
  /** Given by the framework's showModal. */
  close: () => void;
}

/**
 * Assigns a course to chosen users, or once to everyone who has a role or a default location now, with an optional due
 * date. Users who get the role or location later are not assigned. The server refuses users who may not take courses.
 */
const AssignCourseModal: React.FC<AssignCourseModalProps> = ({ courseUuid, courseName, close }) => {
  const { t } = useTranslation();
  const headerRef = useModalHeaderRef();
  const [target, setTarget] = useState<Target>('users');
  const [users, setUsers] = useState<Array<UserWithPerson>>([]);
  const [roleUuid, setRoleUuid] = useState(STUDENT_ROLE_UUID);
  const [location, setLocation] = useState<NamedResource | null>(null);
  const [dateDue, setDateDue] = useState<Date | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // An assignment that reaches nobody new, as when nobody with the role can take courses or everyone already had the
  // course assigned, keeps the modal open to say so, until the choices change. It holds how many already had it.
  const [assignedNobody, setAssignedNobody] = useState<{ alreadyAssigned: number } | null>(null);
  const rolesResult = useRoles();
  const hasTarget = {
    users: users.length > 0,
    // Only a role the list shows, not the default when the list could not be loaded.
    role: rolesResult.roles.some((role) => role.uuid === roleUuid),
    location: location != null,
  }[target];

  const handleAssign = async () => {
    setIsSaving(true);
    setError(null);
    setAssignedNobody(null);
    try {
      const { data } = await assignCourse(
        courseUuid,
        target === 'users'
          ? { users: users.map((user) => user.uuid) }
          : target === 'role'
            ? { role: roleUuid }
            : { location: location.uuid },
        dateDue && toDateString(dateDue),
      );
      if (data.assigned === 0) {
        setAssignedNobody({ alreadyAssigned: data.alreadyAssigned });
        return;
      }
      showSnackbar({
        kind: 'success',
        isLowContrast: true,
        // Those who completed the course need a reset, so the message waits to be read.
        autoClose: !data.alreadyCompleted,
        title: t('courseAssigned', 'Course assigned to {{count}} students', {
          count: data.assigned,
          defaultValue_one: 'Course assigned to {{count}} student',
        }),
        subtitle: [
          data.alreadyAssigned > 0 &&
            t('alreadyAssignedKeepDueDate', '{{count}} students already had it assigned and keep their due date.', {
              count: data.alreadyAssigned,
              defaultValue_one: '{{count}} student already had it assigned and keeps their due date.',
            }),
          data.alreadyCompleted > 0 &&
            t(
              'alreadyCompletedNeedReset',
              '{{count}} students had already completed it and only take it again if you reset it.',
              {
                count: data.alreadyCompleted,
                defaultValue_one: '{{count}} student had already completed it and only takes it again if you reset it.',
              },
            ),
        ]
          .filter(Boolean)
          .join(' '),
      });
      close();
    } catch (assignError) {
      setError(getErrorMessage(t, assignError));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <ModalHeader
        ref={headerRef}
        iconDescription={getCoreTranslation('close')}
        closeModal={close}
        title={t('assignCourseTitle', 'Assign {{course}}', {
          course: isolate(courseName),
          interpolation: { escapeValue: false },
        })}
      />
      <ModalBody hasForm>
        <Stack gap={6}>
          {error && (
            <InlineNotification
              kind="error"
              lowContrast
              hideCloseButton
              title={t('courseNotAssigned', 'The course could not be assigned')}
              subtitle={error}
            />
          )}
          {assignedNobody && (
            <InlineNotification
              kind="warning"
              lowContrast
              hideCloseButton
              title={t('nobodyAssigned', 'Nobody was assigned')}
              subtitle={
                assignedNobody.alreadyAssigned > 0
                  ? t(
                      'allAlreadyAssigned',
                      'All {{count}} students already have this course assigned and keep their due date.',
                      {
                        count: assignedNobody.alreadyAssigned,
                        defaultValue_one: 'The student already has this course assigned and keeps their due date.',
                      },
                    )
                  : target === 'location'
                    ? t('nobodyAtLocationCanTakeCourses', 'No user with this default location can take courses.')
                    : t('nobodyWithRoleCanTakeCourses', 'No user with this role can take courses.')
              }
            />
          )}
          <RadioButtonGroup
            legendText={t('assignTo', 'Assign to')}
            name="assign-target"
            valueSelected={target}
            onChange={(value: Target) => {
              setTarget(value);
              setAssignedNobody(null);
            }}
          >
            <RadioButton id="assign-users" labelText={t('chosenUsers', 'Chosen users')} value="users" autoFocus />
            <RadioButton id="assign-role" labelText={t('everyoneWithRole', 'Everyone with a role')} value="role" />
            <RadioButton
              id="assign-location"
              labelText={t('everyoneAtLocation', 'Everyone at a location')}
              value="location"
            />
          </RadioButtonGroup>
          {target === 'users' && (
            <UserPicker
              users={users}
              onChange={(chosen) => {
                setUsers(chosen);
                setAssignedNobody(null);
              }}
            />
          )}
          {target === 'role' && (
            <RolePicker
              rolesResult={rolesResult}
              roleUuid={roleUuid}
              onChange={(uuid) => {
                setRoleUuid(uuid);
                setAssignedNobody(null);
              }}
            />
          )}
          {target === 'location' && (
            <LocationPicker
              location={location}
              onChange={(chosen) => {
                setLocation(chosen);
                setAssignedNobody(null);
              }}
            />
          )}
          <DueDatePicker
            value={dateDue}
            onChange={(date) => {
              setDateDue(date);
              setAssignedNobody(null);
            }}
          />
        </Stack>
      </ModalBody>
      <ModalFooter>
        <Button kind="secondary" onClick={close}>
          {t('cancel', 'Cancel')}
        </Button>
        <Button kind="primary" onClick={handleAssign} disabled={!hasTarget || isPastDay(dateDue) || isSaving}>
          {isSaving ? <InlineLoading description={t('assigning', 'Assigning...')} /> : t('assign', 'Assign')}
        </Button>
      </ModalFooter>
    </>
  );
};

const UserPicker: React.FC<{ users: Array<UserWithPerson>; onChange: (users: Array<UserWithPerson>) => void }> = ({
  users,
  onChange,
}) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query);
  const { users: found, isLoading, error: searchError } = useUserSearch(debouncedQuery);
  const choices = found.filter((user) => !users.some((chosen) => chosen.uuid === user.uuid));

  return (
    <div>
      <Search
        closeButtonLabelText={t('clearSearchInput', 'Clear search input')}
        size="md"
        labelText={t('findUser', 'Find a user')}
        placeholder={t('findUserByNameOrUsername', 'Find a user by name or username')}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {isLoading && <InlineLoading description={t('searching', 'Searching...')} />}
      {searchError && (
        <InlineNotification
          kind="error"
          lowContrast
          hideCloseButton
          title={t('userSearchFailed', 'The users could not be searched')}
          subtitle={getErrorMessage(t, searchError)}
        />
      )}
      {debouncedQuery && !isLoading && !searchError && found.length === 0 && (
        <p className={styles.noMatches}>{t('noUsersMatch', 'No users match the search')}</p>
      )}
      {choices.length > 0 && (
        <ul className={styles.choices} aria-label={t('matchingUsers', 'Matching users')}>
          {choices.map((user) => (
            <li key={user.uuid}>
              <Button
                kind="ghost"
                size="sm"
                onClick={() => {
                  onChange([...users, user]);
                  setQuery('');
                }}
              >
                {getNameWithUsername(t, user)}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {users.length > 0 && (
        <div className={styles.chosen} aria-label={t('chosenUsers', 'Chosen users')} role="group">
          {users.map((user) => {
            // Names the button by the user it removes, as every tag has one.
            const removeLabel = t('removeItem', 'Remove {{item}}', {
              item: isolate(getNameWithUsername(t, user)),
              interpolation: { escapeValue: false },
            });
            return (
              <DismissibleTag
                key={user.uuid}
                type="blue"
                text={getNameWithUsername(t, user)}
                title={removeLabel}
                dismissTooltipLabel={removeLabel}
                onClose={() => onChange(users.filter((chosen) => chosen.uuid !== user.uuid))}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

interface RolePickerProps {
  rolesResult: ReturnType<typeof useRoles>;
  roleUuid: string;
  onChange: (roleUuid: string) => void;
}

const RolePicker: React.FC<RolePickerProps> = ({ rolesResult: { roles, isLoading, error }, roleUuid, onChange }) => {
  const { t } = useTranslation();

  if (isLoading) {
    return <InlineLoading description={t('loading', 'Loading...')} />;
  }
  if (error) {
    return (
      <InlineNotification
        kind="error"
        lowContrast
        hideCloseButton
        title={t('rolesNotLoaded', 'The roles could not be loaded')}
        subtitle={getErrorMessage(t, error)}
      />
    );
  }
  return (
    <Select
      id="assign-role-select"
      labelText={t('role', 'Role')}
      helperText={t('roleAssignmentHelp', 'Users who get the role later are not assigned.')}
      value={roleUuid}
      onChange={(event) => onChange(event.target.value)}
    >
      {roles.map((role) => (
        <SelectItem key={role.uuid} value={role.uuid} text={role.display} />
      ))}
    </Select>
  );
};

interface LocationPickerProps {
  location: NamedResource | null;
  onChange: (location: NamedResource | null) => void;
}

const LocationPicker: React.FC<LocationPickerProps> = ({ location, onChange }) => {
  const { t } = useTranslation();
  const { locations, error } = useAllLocations();

  return (
    <ResourceComboBox
      id="assign-location-select"
      titleText={t('location', 'Location')}
      helperText={t(
        'locationAssignmentHelp',
        'Assigns the users whose default location is this one or one inside it. Users who get the location later are not assigned.',
      )}
      items={locations}
      error={error}
      value={location}
      onChange={onChange}
    />
  );
};

export default AssignCourseModal;
