import React from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Accordion, AccordionItem, Button, Link } from '@carbon/react';
import { useSession } from '@openmrs/esm-framework';
import { type ConceptCreationContent, type ConceptCreationResponse, type LocalizedText } from '../../../types';
import { useContentLanguage } from '../../../utils/content-language';
import { useNumericLimits } from '../../../utils/exercise-types';
import { getDecimalSeparator, getLocalizedText, withUsername } from '../../../utils/helpers';
import RequirementField from './requirement-field.component';
import UuidInput from './uuid-input.component';
import styles from './requirements.scss';

interface ConceptCreationProps {
  content: ConceptCreationContent;
  onResponseChange: (response: ConceptCreationResponse | null) => void;
  /** The answer the student submitted last, which the inputs start from. */
  initialResponse?: ConceptCreationResponse;
  readOnly?: boolean;
  /** The character that the concept page takes before the decimals of a number, which a preview does not know. */
  decimalSeparator?: string;
}

/* Lists in the requirements have no ids and do not change while shown, so they are keyed by index. */
const ConceptCreation: React.FC<ConceptCreationProps> = ({
  content,
  onResponseChange,
  initialResponse,
  readOnly = false,
  decimalSeparator = getDecimalSeparator(),
}) => {
  const { t } = useTranslation();
  const language = useContentLanguage();
  const session = useSession();
  const { requirements } = content;
  const numericProperties = requirements.numericProperties;
  const numericLimits = useNumericLimits();
  const localize = (text: LocalizedText) => getLocalizedText(language, text);
  // A yes-or-no requirement left out means no, which is graded too.
  const yesOrNo = (value: boolean) => (value ? t('yes', 'Yes') : t('no', 'No'));

  return (
    <>
      <h2>{t('requirements', 'Requirements')}</h2>
      <p>{t('leaveUnlistedEmpty', 'Leave anything not listed here empty.')}</p>

      <dl className={styles.requirementsList}>
        {requirements.name?.primary && (
          <RequirementField
            label={t('fullySpecifiedName', 'Fully specified name')}
            value={withUsername(localize(requirements.name.primary), session?.user)}
          />
        )}

        {requirements.name?.synonyms?.map((synonym, index) => (
          <RequirementField
            key={index}
            label={t('synonym', 'Synonym {{number}}', { number: index + 1 })}
            value={localize(synonym)}
          />
        ))}

        {requirements.name?.searchTerms?.map((term, index) => (
          <RequirementField
            key={index}
            label={t('searchTerm', 'Search term {{number}}', { number: index + 1 })}
            value={localize(term)}
          />
        ))}

        {requirements.name?.shortName && (
          <RequirementField label={t('shortName', 'Short name')} value={localize(requirements.name.shortName)} />
        )}

        {requirements.description && (
          <RequirementField label={t('description', 'Description')} value={localize(requirements.description)} />
        )}

        {/* The concept page always asks for a class and a datatype, so the list says when they are not checked. */}
        <RequirementField
          label={t('class', 'Class')}
          value={requirements.class || t('notChecked', 'Not checked')}
          copyable={false}
        />

        <RequirementField label={t('isSet', 'Is set')} value={yesOrNo(requirements.isSet ?? false)} copyable={false} />

        {requirements.setMembers?.map((member, index) => (
          <RequirementField
            key={index}
            label={t('setMember', 'Set member {{number}}', { number: index + 1 })}
            value={localize(member.conceptName)}
          />
        ))}

        <RequirementField
          label={t('datatype', 'Datatype')}
          value={requirements.datatype || t('notChecked', 'Not checked')}
          copyable={false}
        />

        {/* A numeric concept is graded on allowing decimals even when the exercise gives no numeric properties. */}
        {(numericProperties || requirements.datatype === 'Numeric') && (
          <>
            {numericLimits.map(
              ({ key, label }) =>
                numericProperties?.[key] !== undefined && (
                  <RequirementField
                    key={key}
                    label={label}
                    value={String(numericProperties[key]).replace('.', decimalSeparator)}
                  />
                ),
            )}
            {numericProperties?.units && (
              <RequirementField label={t('units', 'Units')} value={numericProperties.units} />
            )}
            <RequirementField
              label={t('allowDecimal', 'Allow decimal')}
              value={yesOrNo(numericProperties?.allowDecimal ?? false)}
              copyable={false}
            />
            {numericProperties?.displayPrecision !== undefined && (
              <RequirementField
                label={t('displayPrecision', 'Display precision')}
                value={numericProperties.displayPrecision}
              />
            )}
          </>
        )}

        {requirements.codedProperties?.map((coded, index) => (
          <RequirementField
            key={index}
            label={t('answer', 'Answer {{number}}', { number: index + 1 })}
            value={localize(coded.conceptName)}
          />
        ))}

        {requirements.mappings?.map((mapping, index) => (
          <RequirementField
            key={index}
            label={t('mapping', 'Mapping {{number}}', { number: index + 1 })}
            value={`${mapping.relationship} | ${mapping.source} | ${mapping.code}`}
            copyable={false}
          />
        ))}

        {requirements.version && <RequirementField label={t('version', 'Version')} value={requirements.version} />}
      </dl>

      {/* The Legacy UI, which has the concept page, enforces the change, while O3 lets the student in without it. */}
      {!readOnly && session?.user?.userProperties?.forcePassword === 'true' && (
        <p className={styles.passwordNote}>
          {t(
            'passwordChangeFirst',
            'If the new tab asks you to change your password, change it, then come back here and click the button again.',
          )}
        </p>
      )}

      {!readOnly && (
        <Button
          kind="tertiary"
          size="md"
          href={`${window.openmrsBase}/dictionary/concept.form`}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.toolLink}
        >
          {t('openConceptDictionary', 'Add the concept in a new tab')}
        </Button>
      )}

      <Accordion className={styles.helpSection}>
        <AccordionItem title={t('help', 'Help')}>
          <h3>{t('howToNavigateConceptCreation', 'How to navigate to the concept creation page')}</h3>
          <ol>
            <li>{t('openAppMenuStep', 'Open the app menu, the grid icon in the top bar')}</li>
            <li>
              {t(
                'openSystemAdministrationStep',
                "Right-click System Administration and select 'Open in new tab' or 'Open in new window' (opening in a new window allows you to work side-by-side for easier reference)",
              )}
            </li>
            <li>{t('conceptNavigateStep3', 'In the new tab, click Legacy Admin')}</li>
            <li>{t('conceptNavigateStep4', 'On the navigation bar, click Dictionary')}</li>
            <li>{t('conceptNavigateStep5', 'Click Add new Concept')}</li>
          </ol>

          <h3>{t('howToCreateBasicConcept', 'How to create a basic concept')}</h3>
          <ol>
            <li>{t('conceptCreateStep1', 'Fill in the required fields (name, class, datatype)')}</li>
            <li>{t('conceptCreateStep2', 'Add descriptions, mappings, and answers (for coded concepts) as needed')}</li>
            <li>{t('conceptCreateStep3', 'Click Save Concept')}</li>
          </ol>

          <h3>{t('importantNotes', 'Important notes')}</h3>
          <p>
            {t(
              'conceptAnswersNote',
              'When adding answers to coded concepts: Direct copy-paste of concept names does not work. Either type the concept name manually or paste it and delete one character to trigger the search.',
            )}
          </p>

          <h3>{t('howToEditConcept', 'How to edit a concept if something is wrong')}</h3>
          <p>
            {t(
              'conceptEditDescription',
              'To correct your concept, open its details page in the concept dictionary, click Edit, change the fields and save it. Then check your work again.',
            )}
          </p>

          <h3>{t('howConceptIsChecked', 'How your concept is checked')}</h3>
          <p>
            {t(
              'conceptCheckDescription',
              'Check my work finds the concept you created with the fully specified name above. If several of your concepts have this name, enter the UUID of the one to check, which the concept details page shows after you click Save Concept.',
            )}
          </p>

          <h3>{t('additionalResources', 'Additional resources')}</h3>
          <p>
            <Trans
              i18nKey="conceptAdditionalResources"
              defaults="For more detailed information on creating concepts, see the <link>OpenMRS concept management guide</link>."
              components={{
                link: (
                  <Link
                    href="https://guide.openmrs.org/configuration/managing-concepts-and-metadata/"
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                ),
              }}
            />
          </p>
        </AccordionItem>
      </Accordion>

      <UuidInput
        id="concept-uuid-input"
        labelText={t('conceptUuidOptional', 'Or enter the UUID of your concept')}
        initialValue={initialResponse?.conceptUuid}
        onChange={(uuid) => onResponseChange(uuid === null ? null : uuid ? { conceptUuid: uuid } : {})}
        readOnly={readOnly}
      />
    </>
  );
};

export default ConceptCreation;
