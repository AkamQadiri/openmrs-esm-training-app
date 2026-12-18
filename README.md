# OpenMRS Training App

OpenMRS 3.x microfrontend for managing and delivering training courses.

## Overview

The Training App is a learning module for OpenMRS, featuring:

* **Courses**: Lessons and exercises in order, some of them optional. A module opens once the required modules before it are completed. Students rate a course and leave a comment when they finish it
* **Lessons**: Headings, paragraphs, lists, alerts, images, videos and tables
* **Exercises**: Multiple choice, true/false, fill-in-blank, matching, ordering, concept creation, and form creation exercises
* **Course Editor**: Create courses as drafts and publish them, and write their lessons and exercises in every language the server allows, with a preview of each as students see it
* **Course Import and Export**: Download a course as a ZIP archive and import it on another server
* **Progress Tracking**: A dashboard where students continue the course they worked on last and see their progress
* **Analytics Dashboard**: Enrollments, completion rates, statistics for each module, feedback and the students of each course, and the progress of each user
* **Bulk Student Creation**: Create students from a CSV file, after a review that shows which rows need fixes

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
    "defaultStudentPassword": "",
    "defaultStudentLocationUuid": "44c3efb0-2583-4c80-a79e-1f756a03c0a1"
  }
}
```

- `defaultStudentPassword`: the password for bulk created students whose CSV row has none. It is empty by default, so every row needs a password until you set one.
- `defaultStudentLocationUuid`: the uuid of the location set as the default location of bulk created students, such as Outpatient Clinic in the reference application's demo data. Optional; leave it out to set none.

The backend module sets the size and types of media uploads, through the `training.media.maxFileSize` and `training.media.allowedMimeTypes` global properties.

## Backend Dependencies

Requires the OpenMRS Training backend module (version 1.0.0 or later) and the REST Web Services module (version 2.44.0 or later):

```
https://github.com/akamqadiri/openmrs-module-training
```

## Deployment

See the [deployment guide](https://o3-docs.openmrs.org/) for information on deploying frontend modules.

## Resources

* [OpenMRS 3.0 Frontend Documentation](https://o3-docs.openmrs.org/)
* [OpenMRS Forum](https://talk.openmrs.org/)
* [Contributing Guide](https://o3-docs.openmrs.org/en-US/docs/frontend-modules/contributing)

## License

MPL-2.0
