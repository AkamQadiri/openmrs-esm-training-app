# OpenMRS Training App

OpenMRS 3.x microfrontend for managing and delivering training courses.

## Overview

The Training App is a learning module for OpenMRS, featuring:

* **Courses**: Lessons and exercises in order, some of them optional. A module opens once the required modules before it are completed. Students rate a course and leave a comment when they finish it
* **Lessons**: Headings, paragraphs, lists, alerts, images, videos, audio, PDF files that students open or download, and tables
* **Exercises**: Multiple choice, true/false, fill-in-blank, matching, ordering, concept creation, and form creation exercises. A wrong answer stays on screen with the feedback, a retry starts from it (except a concept or form creation retry, which finds the student's work by name again), and the correct answer is shown once no attempts are left. An exercise that allows one attempt says so before it starts. Check my work grades a concept or form creation exercise against the concept or form the student created with the required name, or the one whose UUID they enter
* **Course Editor**: Create unpublished courses and publish them, and write their lessons and exercises in each two-letter language the server allows (a regional locale such as pt_BR uses its base language), with a preview of each as students see it. The editors ask before a page with unsaved changes is left, and the editor of a published course says that students see changes right away
* **Course Import and Export**: Download a course as a ZIP archive and import it on another server
* **Progress Tracking**: A dashboard where students continue the course they worked on last and see their progress
* **Analytics Dashboard**: Enrollments, completion rates, statistics for each module, feedback and the students of each course, in pages that can be searched by name or username, and the progress of each student, found by name or username
* **Bulk Student Creation**: Create students from a CSV file, after a review that shows which rows need fixes. A student whose row has no password gets a random one, which the results show once and offer as a CSV download; the page asks before it is left while they are not downloaded. Passwords given in the file must meet the default OpenMRS password policy. Gender is M, F, O or U

## Getting Started

### Prerequisites

* Node.js 24 or later
* Yarn: any version works, because `.yarnrc.yml` hands every command to the release in `.yarn/releases`. Node 24 ships it through `corepack enable`; on Node 25 and later, install corepack first with `npm install -g corepack`.

### Installation

```bash
yarn install
```

### Running the App

```bash
yarn start
```

This launches a dev server for the OpenMRS SPA with the Training app. Access it at:

```
http://localhost:8080/openmrs/spa/training
```

The dev server sends API requests to dev3.openmrs.org, which doesn't have the Training module. Point it at a server that has the module with `--backend`, and choose another port when that server uses 8080:

```bash
yarn start --backend http://localhost:8080 --port 8081
```

### Running Tests

```bash
# Run all tests once
yarn test

# Rerun tests as files change
yarn test:watch

# Run lint, type checks and tests with coverage
yarn verify
```

## Compatibility

The app runs in app shell 8.x to 11.x and is verified on O3 3.5 (app shell 8.0.0) and O3 3.8 (app shell 11.0.0). The OpenMRS build tooling (`openmrs`, `@openmrs/esm-framework` and `@openmrs/esm-styleguide`) is pinned to 10.0.0, because apps built with version 11 of the tooling only load in app shell 11 (O3 3.8) and later. Moving it to a newer version drops support for O3 3.5 to 3.7.

## Configuration

The app supports the following configuration options:

```json
{
  "@openmrs/esm-training-app": {
    "defaultStudentLocationUuid": "44c3efb0-2583-4c80-a79e-1f756a03c0a1"
  }
}
```

- `defaultStudentLocationUuid`: the uuid of the location set as the default location of bulk created students, such as Outpatient Clinic in the reference application's demo data. Optional; leave it out to set none.

The backend module sets the size and types of media uploads, through the `training.media.maxFileSize` and `training.media.allowedMimeTypes` global properties.

## Backend Dependencies

Requires the OpenMRS Training backend module (version 1.0.0 or later) and the REST Web Services module (version 2.44.0 or later):

```
https://github.com/akamqadiri/openmrs-module-training
```

The backend module's README lists its known limitations.

## Deployment

See the [deployment guide](https://o3-docs.openmrs.org/) for information on deploying frontend modules.

## Resources

* [OpenMRS 3.0 Frontend Documentation](https://o3-docs.openmrs.org/)
* [OpenMRS Forum](https://talk.openmrs.org/)
* [Contributing Guide](https://o3-docs.openmrs.org/en-US/docs/frontend-modules/contributing)

## License

MPL-2.0
