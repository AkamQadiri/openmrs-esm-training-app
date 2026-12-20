import React from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Accordion, AccordionItem, Link } from '@carbon/react';
import { useSession } from '@openmrs/esm-framework';
import { type ConceptCreationContent, type ConceptCreationResponse, type LocalizedText } from '../../../types';
import { useContentLanguage } from '../../../utils/content-language';
import { getLocalizedText } from '../../../utils/helpers';
import RequirementField from './requirement-field.component';
import UuidInput from './uuid-input.component';
import styles from './requirements.scss';

interface ConceptCreationProps {
  content: ConceptCreationContent;
  onResponseChange: (response: ConceptCreationResponse | null) => void;
  /** The answer the student submitted last, which the inputs start from. */
  initialResponse?: ConceptCreationResponse;
  readOnly?: boolean;
}

/* Lists in the requirements have no ids and do not change while shown, so they are keyed by index. */
const ConceptCreation: React.FC<ConceptCreationProps> = ({
  content,
  onResponseChange,
  initialResponse,
  readOnly = false,
}) => {
  const { t } = useTranslation();
  const language = useContentLanguage();
  const session = useSession();
  const { requirements } = content;
  const numericProperties = requirements.numericProperties;
  const localize = (text: LocalizedText) => getLocalizedText(language, text);
  const yesOrNo = (value: boolean) => (value ? t('yes', 'Yes') : t('no', 'No'));

  return (
    <>
      <h2>{t('requirements', 'Requirements')}</h2>

      <dl className={styles.requirementsList}>
        {requirements.name?.primary && (
          // The username keeps each student's concept name unique.
          <RequirementField
            label={t('fullySpecifiedName', 'Fully specified name')}
            value={`${localize(requirements.name.primary)} - ${session?.user.username}`}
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

        {requirements.class && (
          <RequirementField label={t('class', 'Class')} value={requirements.class} copyable={false} />
        )}

        {requirements.isSet !== undefined && (
          <RequirementField label={t('isSet', 'Is set')} value={yesOrNo(requirements.isSet)} copyable={false} />
        )}

        {requirements.setMembers?.map((member, index) => (
          <RequirementField
            key={index}
            label={t('setMember', 'Set member {{number}}', { number: index + 1 })}
            value={localize(member.conceptName)}
          />
        ))}

        {requirements.datatype && (
          <RequirementField label={t('datatype', 'Datatype')} value={requirements.datatype} copyable={false} />
        )}

        {numericProperties && (
          <>
            {numericProperties.hiAbsolute !== undefined && (
              <RequirementField label={t('absoluteHigh', 'Absolute high')} value={numericProperties.hiAbsolute} />
            )}
            {numericProperties.hiCritical !== undefined && (
              <RequirementField label={t('criticalHigh', 'Critical high')} value={numericProperties.hiCritical} />
            )}
            {numericProperties.hiNormal !== undefined && (
              <RequirementField label={t('normalHigh', 'Normal high')} value={numericProperties.hiNormal} />
            )}
            {numericProperties.lowNormal !== undefined && (
              <RequirementField label={t('normalLow', 'Normal low')} value={numericProperties.lowNormal} />
            )}
            {numericProperties.lowCritical !== undefined && (
              <RequirementField label={t('criticalLow', 'Critical low')} value={numericProperties.lowCritical} />
            )}
            {numericProperties.lowAbsolute !== undefined && (
              <RequirementField label={t('absoluteLow', 'Absolute low')} value={numericProperties.lowAbsolute} />
            )}
            {numericProperties.units && (
              <RequirementField label={t('units', 'Units')} value={numericProperties.units} />
            )}
            {numericProperties.allowDecimal !== undefined && (
              <RequirementField
                label={t('allowDecimal', 'Allow decimal')}
                value={yesOrNo(numericProperties.allowDecimal)}
                copyable={false}
              />
            )}
            {numericProperties.displayPrecision !== undefined && (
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

      <Accordion className={styles.helpSection}>
        <AccordionItem title={t('help', 'Help')}>
          <h3>{t('howToNavigateConceptCreation', 'How to navigate to the concept creation page')}</h3>
          <ol>
            <li>{t('openAppMenuStep', 'Click the top right app menu')}</li>
            <li>
              {t(
                'openSystemAdministrationStep',
                "Right-click System Administration and select 'Open in new tab' or 'Open in new window' (opening in a new window allows you to work side-by-side for easier reference)",
              )}
            </li>
            <li>{t('conceptNavigateStep3', 'In the new tab, click Legacy Admin')}</li>
            <li>{t('conceptNavigateStep4', 'On the navigation bar, click Dictionary')}</li>
            <li>{t('conceptNavigateStep5', 'Click Add new concept')}</li>
          </ol>

          <h3>{t('howToCreateBasicConcept', 'How to create a basic concept')}</h3>
          <ol>
            <li>{t('conceptCreateStep1', 'Fill in the required fields (name, class, datatype)')}</li>
            <li>{t('conceptCreateStep2', 'Add descriptions, mappings, and answers (for coded concepts) as needed')}</li>
            <li>{t('conceptCreateStep3', 'Click Save')}</li>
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
              'If you made a mistake or need to modify the concept, you can edit it by navigating to the concept details page and clicking the Edit button. This allows you to correct any fields and resubmit the concept.',
            )}
          </p>

          <h3>{t('howConceptIsChecked', 'How your concept is checked')}</h3>
          <p>
            {t(
              'conceptCheckDescription',
              'Check my work finds the concept you created with the fully specified name above. If you gave it another name, enter its UUID instead, which the concept details page shows after you click Save.',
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
