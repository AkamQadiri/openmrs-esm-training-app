# OpenMRS Training App

![OpenMRS CI](https://github.com/AkamQadiri/openmrs-esm-training-app/actions/workflows/ci.yml/badge.svg)

OpenMRS 3.x microfrontend for managing and delivering training courses.

## Overview

The Training App is a learning module for OpenMRS, featuring:

* **Courses**: Lessons and exercises in order, some of them optional, with the time each takes. A module opens once the required modules before it are completed. Students rate a course and leave a comment when they finish it, and get a printable certificate. A course's score is the share of its required exercises, or of all its exercises when none is required, answered correctly at the first graded attempt, shown once the course is completed; each question of a set counts. Students are told what passing takes and that their first answer counts before they answer. A course with a pass mark gives the certificate only to students whose score reaches it, and marks the others as not passed. The completion page and the course outline mark each graded exercise right or wrong at the first try, and say so when a later correct answer did not count. The certificate gives its verification code and the address of the backend module's public page, where anyone can check it. Training managers and analysts also verify codes at `/training/verify`, where a manager can revoke a certificate, with a reason that the student reads, and restore it; a code is found with or without spaces and dashes. A course can say how many months its certificate is valid. From 30 days before it expires, or once it is revoked, the student can take the course again, and a course that was assigned is assigned again. The course page lists the learning objectives and who the course is for. The catalog sorts courses by name or date, filters them by category, shows a student's assigned courses alone with the one due soonest first, keeps listing the courses a student is enrolled in after they are unpublished or retired, and shows which languages a course is translated into and how long it takes, as a minimum where some modules have no estimate
* **Lessons**: Headings, paragraphs with bold, italic, code and links, lists, alerts, images, videos and audio with WebVTT captions in each language, PDF files that students open or download, and tables. An image, video, audio file or PDF file can have another version for a language. Students can print a lesson, and download a course's lessons with their images as one web page to read without a connection
* **Exercises**: Multiple choice with one or several right answers, true/false, fill-in-blank, matching, ordering, concept creation, form creation, and clinic task exercises, and sets of several questions. Multiple choice options can be shuffled, and each can have a message for the students who chose it. In a set, a retry asks only the questions that were answered wrong. What a student enters is saved as they go, so that they can go on later. After a correct answer, students can practice the exercise again without changing their score. A wrong answer stays on screen with the feedback, and a retry starts from an empty answer (a concept or form creation retry finds the student's work by name again), and the correct answer is shown once no attempts are left. An exercise that allows one attempt says so before it starts. A question can show an image, uploaded or linked, with text for screen readers, which students click to enlarge. Check my work grades a concept or form creation exercise against the concept or form the student created with the required name, or the one whose UUID they enter. In a clinic task the student registers a made-up patient in O3, starts a visit and records observations, allergies and conditions, and the check looks for them in the patient's chart
* **Course Editor**: Create unpublished courses and publish them, and write their lessons and exercises in each two-letter language the server allows (a regional locale such as pt_BR uses its base language), with a preview of each as students see it, where the author can check answers, and the number of texts left to translate in each language. A field warns when it holds text written right to left, such as Arabic, while a language written left to right is chosen. A concept or form creation exercise warns when the server has no concept class, concept source or encounter type with the name the author gives. The editors ask before a page with unsaved changes is left, or another exercise type drops what was entered, and the editor of a published course says that students see changes right away. Once students are enrolled in a course, its modules and pass mark change only in a new revision: a draft copy that, once published, replaces the course for new students while those partway through finish the one they started. Publishing or unpublishing a course, and changing the correct answer of an exercise that students have answered, asks first. A course can add a lesson or exercise of another course, which both then share, and the editor marks the modules without a time estimate. Managers try out an unpublished course in a test enrollment that they can start over and that becomes a real enrollment, from the start, when they enroll in or are assigned the course once it is published, and duplicate, retire, restore or permanently delete a course
* **Assignments**: Assign a course to chosen students, or once to everyone who has a role or a default location, with an optional due date that a manager can change later, for one student or several. Students who already have the course assigned keep their assignment and its due date, so a role can be assigned again to reach its new members. A due date is a day: the course is due through the end of that day in the server's time zone. Students see the course as assigned, due or overdue, and get a reminder in the app at most once a day of courses newly assigned, due today, due within a week or overdue
* **Course Import and Export**: Download a course as a ZIP archive and import it on another server
* **Progress Tracking**: A dashboard where students continue the course due soonest, or else the one they worked on last, and see their progress. In O3 3.8 and later the same dashboard is a Training tab on the home page
* **Analytics Dashboard**: Enrollments, completion rates, scores and passes, assignments, statistics for each module, how students answered each multiple choice and true/false exercise on their first try, feedback and the students of each course, retired courses included, in pages that can be searched by name or username and exported as CSV. The progress of each student, found by name or username, with each module and attempt in a course, where a manager can reset a module or the course, change the due date or take an assignment off, and with what the last check of a practical exercise found. A report of the assigned courses across every course, filtered by course, role, location, status (not started, in progress, overdue, not passed or completed) and student, and exported as CSV, with a summary of how many are in each status and the completion rate. The report marks the courses completed after their due date, and can show only those, or only the courses completed between two days
* **Student Concepts and Forms**: A list of the concepts and forms that students created in exercises, in pages that can be searched, where a manager retires the practice ones one at a time or together
* **Bulk Student Creation**: Create students from a CSV file saved as UTF-8 (CSV UTF-8 in Excel; other encodings are refused, since most files do not say which one they use), after a review that shows which rows need fixes, such as a username another user has. Looking up the usernames takes the Get Users privilege, which the module's Instructor role has. A student whose row has no password gets a random one, which the results show once and offer as a CSV download; the page asks before it is left while they are not downloaded. Passwords given in the file must meet the default OpenMRS password policy. Each student is flagged to change the password at the first login, which O3 3.8 does not yet enforce. Gender is M, F, O or U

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
    "defaultStudentLocationUuid": "44c3efb0-2583-4c80-a79e-1f756a03c0a1",
    "certificateIssuer": "Kigali Training Center"
  }
}
```

- `defaultStudentLocationUuid`: the uuid of the location set as the default location of bulk created students, such as Outpatient Clinic in the reference application's demo data. Optional; leave it out to set none.
- `certificateIssuer`: the organization that issues the certificates, such as the hospital or training program, shown on each certificate. Optional; leave it out to name none.

The backend module sets the size and types of media uploads, through the `training.media.maxFileSize` and `training.media.allowedMimeTypes` global properties.

A lesson or an exercise question can also link to an image, and a lesson to a video or audio file, on another site, at an `http` or `https` address. The reference application's gateway sends a Content Security Policy that allows only files from the OpenMRS server, so students see a linked file only once the deployment's policy allows its site (`img-src` for images, `media-src` for video and audio). Uploaded files always work.

## Backend Dependencies

Requires the OpenMRS Training backend module (version 1.0.0 or later) and the REST Web Services module (version 2.44.0 or later):

```
https://github.com/akamqadiri/openmrs-module-training
```

The backend module's README lists its known limitations.

## Deployment

See the [deployment guide](https://o3-docs.openmrs.org/) for information on deploying frontend modules. Deploy the app to a training server of its own, not to the one that holds patient records: see the [backend module's README](https://github.com/AkamQadiri/openmrs-module-training#installation) for why.

On that server, have the login app open Training after sign-in. The home page of O3 3.8 is the service queues, which show an error over the page to users who have only the Training: Student role:

```json
{
  "@openmrs/esm-login-app": {
    "links": {
      "loginSuccess": "${openmrsSpaBase}/training"
    }
  }
}
```

## Resources

* [OpenMRS 3.0 Frontend Documentation](https://o3-docs.openmrs.org/)
* [OpenMRS Forum](https://talk.openmrs.org/)
* [Contributing Guide](https://o3-docs.openmrs.org/en-US/docs/frontend-modules/contributing)

## License

MPL-2.0
