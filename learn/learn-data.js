/* Catalog and page content for the local Learn preview.
   Sample entries are fake and marked as such. No invented real names. */
window.DESKS_LEARN_DATA = {
  advisory: "Check with your doctor if pregnant, nursing, or on medication.",
  pieces: [
    {
      id: "recipe_corner",
      title: "Recipe Corner",
      about: "Opens the Recipe Shelf, as it is now. This lives on Bryan's page, not in the Cooking genre.",
      genres: [],
      type: "page",
      teacher: "Bryan",
      liveDefault: true,
      href: "recipe-corner.html"
    },
    {
      id: "featured_workshop",
      title: "Sample, replace me",
      about: "A placeholder for a featured workshop of Bryan's. No real workshop is listed here.",
      genres: ["functional_movement"],
      type: "workshop",
      teacher: "Bryan",
      liveDefault: false,
      sample: true,
      featured: true,
      href: "functional-movement/#in-person"
    },
    {
      id: "featured_class",
      title: "Sample, replace me",
      about: "A placeholder for a featured class of Bryan's. No real class is listed here.",
      genres: ["functional_movement"],
      type: "class",
      teacher: "Bryan",
      liveDefault: false,
      sample: true,
      featured: true,
      href: "functional-movement/#online"
    },
    {
      id: "functional_movement",
      title: "Functional Movement",
      about: "A genre for functional movement. This brings together what used to be listed separately as mobility and balance.",
      genres: ["functional_movement"],
      type: "page",
      teacher: "",
      liveDefault: false,
      href: "functional-movement/"
    },
    {
      id: "fm_inperson",
      title: "Sample, replace me",
      about: "A placeholder for a live in-person offering in Functional Movement. No real workshop is listed here, and no teacher or date has been added.",
      genres: ["functional_movement"],
      type: "workshop",
      teacher: "Bryan",
      liveDefault: false,
      sample: true,
      href: "functional-movement/#in-person"
    },
    {
      id: "fm_online",
      title: "Sample, replace me",
      about: "A placeholder for a live online offering in Functional Movement. No real session is listed here.",
      genres: ["functional_movement"],
      type: "class",
      teacher: "Bryan",
      liveDefault: false,
      sample: true,
      href: "functional-movement/#online"
    },
    {
      id: "fm_writing",
      title: "Sample, replace me",
      about: "A placeholder writing in Functional Movement. No real article or finding is published here.",
      genres: ["functional_movement"],
      type: "writings",
      teacher: "Bryan",
      liveDefault: false,
      sample: true,
      href: "functional-movement/#resources"
    },
    {
      id: "fm_video",
      title: "Sample, replace me",
      about: "A placeholder for a video in Functional Movement. There is no video file and no one else's video is embedded here.",
      genres: ["functional_movement"],
      type: "videos",
      teacher: "Bryan",
      liveDefault: false,
      sample: true,
      href: "functional-movement/#resources"
    },
    {
      id: "fm_reading",
      title: "Sample, replace me",
      about: "A placeholder reading in Functional Movement. No outside text has been copied in.",
      genres: ["functional_movement"],
      type: "readings",
      teacher: "Bryan",
      liveDefault: false,
      sample: true,
      href: "functional-movement/#resources"
    },
    {
      id: "ce_short",
      title: "Sample, replace me — short recorded course",
      about: "A placeholder for a short free recorded course: a lecture, plus the material that goes with it. This is the doorway into a matching longer workshop. There is no video file here.",
      genres: [],
      type: "continuing_education",
      teacher: "Bryan",
      liveDefault: false,
      sample: true,
      pair: "ce_workshop",
      href: "continuing-education/#ce-short"
    },
    {
      id: "ce_workshop",
      title: "Sample, replace me — longer workshop",
      about: "A placeholder for the matching longer workshop, in person or live online. It is the next step after the short recorded course. No real course title or credit wording is listed here.",
      genres: [],
      type: "continuing_education",
      teacher: "Bryan",
      liveDefault: false,
      sample: true,
      pair: "ce_short",
      href: "continuing-education/#ce-workshop"
    },
    {
      id: "continuing_education",
      title: "Continuing education",
      about: "Short free recorded courses as a doorway into a matching longer workshop, and a place for other people later if they like this format.",
      genres: [],
      type: "continuing_education",
      teacher: "",
      liveDefault: false,
      href: "continuing-education/"
    },
    {
      id: "other_videos",
      title: "Other videos",
      about: "A place for Bryan's videos first, then a separate group of links to other people's work. No one else's videos are embedded.",
      genres: [],
      type: "other_videos",
      teacher: "",
      liveDefault: false,
      href: "other-videos/"
    },
    {
      id: "meditation",
      title: "Meditation",
      about: "A genre for meditation. Nothing is listed yet.",
      genres: ["meditation"],
      type: "page",
      teacher: "",
      liveDefault: false,
      href: "meditation/"
    },
    {
      id: "psychology",
      title: "Psychology",
      about: "A genre for psychology. Subsections can be added later. Nothing is listed yet.",
      genres: ["psychology"],
      type: "page",
      teacher: "",
      liveDefault: false,
      href: "psychology/"
    },
    {
      id: "cooking",
      title: "Cooking",
      about: "A genre for everyone's cooking that will be part of this. It does not include Recipe Corner.",
      genres: ["cooking"],
      type: "page",
      teacher: "",
      liveDefault: false,
      href: "cooking/"
    },
    {
      id: "herbs_teas_tinctures",
      title: "Herbs, teas, and tinctures",
      about: "A genre for herbs, teas, and tinctures. Room for Bryan's words next to linked sources. Empty until he and Tom add to it.",
      genres: ["herbs_teas_tinctures"],
      type: "page",
      teacher: "",
      liveDefault: false,
      href: "herbs-teas-and-tinctures/"
    },
    {
      id: "supplements_extracts",
      title: "Supplements and extracts",
      about: "A genre for supplements and extracts, open to everyone like the other genres. Empty until someone adds to it.",
      genres: ["supplements_extracts"],
      type: "page",
      teacher: "",
      liveDefault: false,
      href: "supplements-and-extracts/"
    },
    {
      id: "massage",
      title: "Massage",
      about: "A genre for massage teaching. Suggested paths are structure only, until classes are written.",
      genres: ["massage"],
      type: "page",
      teacher: "",
      liveDefault: false,
      href: "massage/"
    }
  ],
  samplePodcasts: [
    {
      id: "sample_pod_meditation",
      title: "Sample, replace me",
      note: "A placeholder show, tagged so it can be found when someone looks under Meditation. No real show or episodes are listed here, and nothing is embedded.",
      href: "",
      genres: ["meditation"],
      sample: true,
      liveDefault: false
    },
    {
      id: "sample_pod_movement",
      title: "Sample, replace me",
      note: "A placeholder show, tagged with Functional Movement and Cooking so search can find it under more than one topic. No real show or episodes are listed here.",
      href: "",
      genres: ["functional_movement", "cooking"],
      sample: true,
      liveDefault: false
    }
  ],
  podcastSlots: [
    { id: "bryans_podcast", title: "A place for Bryan's podcast", note: "This slot is here so his show can be added later. No episodes have been added, and nothing is embedded.", genres: [], slot: true, liveDefault: false },
    { id: "rooted_perspectives", title: "A place for Rooted Perspectives", note: "This slot is here so Rooted Perspectives can join the lineup later. No episodes have been added, and nothing is embedded.", genres: [], slot: true, liveDefault: false }
  ],
  pages: {
    functional_movement: {
      title: "Functional Movement",
      intro: "This is a placeholder genre page so the layout can be tried. Sample cards below are fake and meant to be replaced.",
      sample: true,
      offerings: {
        in_person: [
          { id: "in-person", sample: true, title: "Sample, replace me", body: "A placeholder for a live in-person offering. No real workshop is listed here, and no teacher or date has been added." }
        ],
        online: [
          { id: "online", sample: true, title: "Sample, replace me", body: "A placeholder for a live online offering. No real session is listed here." }
        ]
      },
      resources: [
        { id: "fm-r1", type: "writings", sample: true, title: "Sample, replace me", body: "A placeholder writing. No real article or finding is published here." },
        { id: "fm-r2", type: "videos", sample: true, title: "Sample, replace me", body: "A placeholder for a video. There is no video file and no one else's video is embedded here." },
        { id: "fm-r3", type: "readings", sample: true, title: "Sample, replace me", body: "A placeholder reading. No outside text has been copied in." }
      ]
    },
    continuing_education: {
      title: "Continuing education",
      intro: "This is a sample so the doorway can be tried: a short free recorded course leading into a matching longer workshop. Everything below is fake and meant to be replaced. No credit hours or provider wording are listed. If a workshop had no date, the recording would stand alone, with no broken link.",
      sample: true,
      kind: "continuing_education",
      offerings: {
        in_person: [
          { id: "ce-workshop", sample: true, title: "Sample, replace me — longer workshop (in person)", body: "A placeholder for the matching longer workshop, in person. It is the next step after the short recorded course below. No real course title or credit wording is listed here." }
        ],
        online: [
          { id: "ce-workshop-online", sample: true, title: "Sample, replace me — longer workshop (live online)", body: "A placeholder for the same matching longer workshop, offered live online. No real session is listed here." }
        ]
      },
      resources: [
        { id: "ce-short", type: "videos", sample: true, doorway: true, title: "Sample, replace me — short recorded course", body: "A placeholder for a short free recorded course: a lecture, plus the material that goes with it. There is no video file here. This is the doorway into the matching longer workshop above." }
      ],
      otherTeachers: true
    },
    meditation: { title: "Meditation", intro: "A placeholder genre. The layout is here so it can be edited later. Nothing is listed yet." },
    psychology: { title: "Psychology", intro: "A placeholder genre, kept straightforward for now. Subsections can be added later. Nothing is listed yet." },
    cooking: { title: "Cooking", intro: "A genre for everyone's cooking that will be part of this. Recipe Corner is not part of this genre; it lives on Bryan's page. No recipes have been added here." },
    herbs_teas_tinctures: {
      title: "Herbs, teas, and tinctures",
      intro: "A placeholder for Bryan's words next to linked sources. Empty until he and Tom add to it. No herbs, amounts, or lesson content have been added.",
      kind: "herbs"
    },
    supplements_extracts: {
      title: "Supplements and extracts",
      intro: "A placeholder genre, open to everyone like the others. Empty until someone adds to it. No supplements, extracts, amounts, blends, or health claims have been added.",
      kind: "supplements"
    },
    massage: {
      title: "Massage",
      intro: "A genre for massage teaching, not only under continuing education. Suggested paths are structure only. No class copy has been written yet, and session prices are not listed here.",
      kind: "massage"
    },
    other_videos: {
      title: "Other videos",
      intro: "Bryan's videos first, kept separate from links to other people's work. No videos have been added, and no one else's videos are embedded.",
      kind: "other_videos"
    }
  }
};
