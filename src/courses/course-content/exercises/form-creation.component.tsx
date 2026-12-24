import React from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Accordion, AccordionItem, Button, Link } from '@carbon/react';
import { useSession } from '@openmrs/esm-framework';
import { type FormCreationContent, type FormCreationResponse, type LocalizedText } from '../../../types';
import { useContentLanguage } from '../../../utils/content-language';
import { getLocalizedText, withUsername } from '../../../utils/helpers';
import RequirementField from './requirement-field.component';
import UuidInput from './uuid-input.component';
import requirementStyles from './requirements.scss';
import styles from './form-creation.scss';

interface FormCreationProps {
  content: FormCreationContent;
  onResponseChange: (response: FormCreationResponse | null) => void;
  /** The answer the student submitted last, which the inputs start from. */
  initialResponse?: FormCreationResponse;
  readOnly?: boolean;
}

/* Pages, sections and questions have no ids and do not change while shown, so they are keyed by index. */
const FormCreation: React.FC<FormCreationProps> = ({
  content,
  onResponseChange,
  initialResponse,
  readOnly = false,
}) => {
  const { t } = useTranslation();
  const language = useContentLanguage();
  const session = useSession();
  const { requirements } = content;
  const localize = (text: LocalizedText) => getLocalizedText(language, text);
  // A yes-or-no requirement left out means no, which is graded too.
  const yesOrNo = (value: boolean) => (value ? t('yes', 'Yes') : t('no', 'No'));

  return (
    <>
      <h2>{t('requirements', 'Requirements')}</h2>
      <p>{t('leaveUnlistedEmpty', 'Leave anything not listed here empty.')}</p>

      <dl className={requirementStyles.requirementsList}>
        <RequirementField label={t('name', 'Name')} value={withUsername(localize(requirements.name), session?.user)} />
        <RequirementField label={t('description', 'Description')} value={localize(requirements.description)} />
        <RequirementField label={t('version', 'Version')} value={requirements.version} />
        <RequirementField
          label={t('encounterType', 'Encounter type')}
          value={requirements.encounterType}
          copyable={false}
        />
        <RequirementField
          label={t('published', 'Published')}
          value={yesOrNo(requirements.published ?? false)}
          copyable={false}
        />
      </dl>

      {requirements.pages.length > 0 && (
        <ol className={styles.pages}>
          {requirements.pages.map((page, pageIndex) => (
            <li key={pageIndex} className={styles.page}>
              <dl>
                <RequirementField
                  label={t('page', 'Page {{number}}', { number: pageIndex + 1 })}
                  value={localize(page.label)}
                />
              </dl>

              {page.sections.length > 0 && (
                <ol>
                  {page.sections.map((section, sectionIndex) => (
                    <li key={sectionIndex} className={styles.section}>
                      <dl>
                        <RequirementField
                          label={t('section', 'Section {{number}}', { number: sectionIndex + 1 })}
                          value={localize(section.label)}
                        />
                        <RequirementField
                          label={t('keepSectionExpanded', 'Keep section expanded')}
                          value={yesOrNo(section.isExpanded ?? false)}
                          copyable={false}
                        />
                      </dl>

                      {section.questions.length > 0 && (
                        <ol>
                          {section.questions.map((question, questionIndex) => (
                            <li key={questionIndex} className={styles.question}>
                              <dl>
                                <RequirementField
                                  className={styles.questionField}
                                  label={t('questionLabel', 'Question label')}
                                  value={localize(question.label)}
                                />
                                <RequirementField
                                  className={styles.questionField}
                                  label={t('questionId', 'Question ID')}
                                  value={localize(question.id)}
                                />
                                <RequirementField
                                  className={styles.questionField}
                                  label={t('questionType', 'Question type')}
                                  value={question.type}
                                  copyable={false}
                                />
                                <RequirementField
                                  className={styles.questionField}
                                  label={t('renderingType', 'Rendering type')}
                                  value={question.questionOptions.rendering}
                                  copyable={false}
                                />
                                <RequirementField
                                  className={styles.questionField}
                                  label={t('requiredQuestion', 'Required')}
                                  value={yesOrNo(question.required ?? false)}
                                  copyable={false}
                                />
                                {(localize(question.questionOptions.concept.name) ||
                                  question.questionOptions.concept.id) && (
                                  <RequirementField
                                    className={styles.questionField}
                                    label={t('concept', 'Concept')}
                                    value={
                                      localize(question.questionOptions.concept.name) ||
                                      question.questionOptions.concept.id
                                    }
                                  />
                                )}
                                {question.questionOptions.min && (
                                  <RequirementField
                                    className={styles.questionField}
                                    label={t('min', 'Min')}
                                    value={question.questionOptions.min}
                                  />
                                )}
                                {question.questionOptions.max && (
                                  <RequirementField
                                    className={styles.questionField}
                                    label={t('max', 'Max')}
                                    value={question.questionOptions.max}
                                  />
                                )}
                              </dl>
                            </li>
                          ))}
                        </ol>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </li>
          ))}
        </ol>
      )}

      {!readOnly && (
        <Button
          kind="tertiary"
          size="md"
          href={`${window.spaBase}/form-builder/new`}
          target="_blank"
          rel="noopener noreferrer"
          className={requirementStyles.toolLink}
        >
          {t('openFormBuilder', 'Build the form in a new tab')}
        </Button>
      )}

      <Accordion className={requirementStyles.helpSection}>
        <AccordionItem title={t('help', 'Help')}>
          <h3>{t('howToNavigateFormBuilder', 'How to navigate to the form builder page')}</h3>
          <ol>
            <li>{t('openAppMenuStep', 'Open the app menu, the grid icon in the top bar')}</li>
            <li>
              {t(
                'openSystemAdministrationStep',
                "Right-click System Administration and select 'Open in new tab' or 'Open in new window' (opening in a new window allows you to work side-by-side for easier reference)",
              )}
            </li>
            <li>{t('formNavigateStep3', 'In the new tab, click Form Builder')}</li>
            <li>{t('formNavigateStep4', 'Click Create a new form')}</li>
            <li>{t('formNavigateStep5', 'Click Interactive Builder')}</li>
            <li>{t('formNavigateStep6', 'Click Start building')}</li>
          </ol>

          <h3>{t('howToCreateBasicForm', 'How to create a basic form')}</h3>
          <ol>
            <li>{t('formCreateStep1', 'Fill in the form name and description')}</li>
            <li>{t('formCreateStep2', 'Create a page by clicking Add Page')}</li>
            <li>{t('formCreateStep3', 'Fill in the page title')}</li>
            <li>{t('formCreateStep4', 'Create a section by clicking Add Section')}</li>
            <li>
              {t(
                'formCreateStep5',
                'Fill in the section title, and check or clear Keep section expanded as the requirements say',
              )}
            </li>
            <li>{t('formCreateStep6', 'Expand the section by clicking it inside the interactive builder')}</li>
            <li>{t('formCreateStep7', 'Click the Add Question button that appears inside the section')}</li>
            <li>{t('formCreateStep8', 'Configure each page, section and question as needed')}</li>
            <li>
              {t('formCreateStep9', 'When saving, fill in the Version and Encounter Type fields, then save the form')}
            </li>
          </ol>

          <h3>{t('howFormIsChecked', 'How your form is checked')}</h3>
          <p>
            {t(
              'formCheckDescription',
              'Check my work finds the form you created with the name above. If several of your forms have this name, enter the UUID of the one to check, which the Audit Details tab of the form shows after you save it.',
            )}
          </p>

          <h3>{t('additionalResources', 'Additional resources')}</h3>
          <p>
            <Trans
              i18nKey="formAdditionalResources"
              defaults="For more detailed information on creating forms, see the <link>OpenMRS form building guide</link>."
              components={{
                link: (
                  <Link
                    href="https://o3-docs.openmrs.org/en-US/docs/forms-in-o3/build-forms-with-o3-form-builder"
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
        id="form-uuid-input"
        labelText={t('formUuidOptional', 'Or enter the UUID of your form')}
        initialValue={initialResponse?.formUuid}
        onChange={(uuid) => onResponseChange(uuid === null ? null : uuid ? { formUuid: uuid } : {})}
        readOnly={readOnly}
      />
    </>
  );
};

export default FormCreation;
