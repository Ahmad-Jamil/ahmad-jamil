// Static facts about the site owner that the public pages show.
// Everything that can change often (experience, projects, skills) comes from the API.
// Fields set to null are hidden until filled in.
export const PROFILE = {
  name: 'Ahmad Jamil',
  role: 'Software Engineer',
  // One sentence a recruiter can repeat. Replace with your strongest, most specific claim.
  pitch:
    'I design, build and run backend systems in PHP, Go and Python on GCP and Kubernetes, from API design through to production.',
  location: 'Nicosia, Cyprus',
  availability: 'Open to new roles, on-site in Cyprus or remote',
  email: 'tzamil1991@gmail.com',
  phone: '+357 99 142840',
  linkedin: null, // e.g. 'https://www.linkedin.com/in/<handle>'
  github: null, // e.g. 'https://github.com/<handle>'
  careerStart: '2019-07-01',
  // Headline results shown on the home page. Replace each with a real, measurable outcome.
  highlights: [
    { value: null, label: 'Add a measurable result, e.g. "Cut API p95 latency from 1.8 s to 400 ms"' },
    { value: null, label: 'Add a scale signal, e.g. "Services used by 3M+ employees at 1,000+ companies"' },
    { value: null, label: 'Add an ownership signal, e.g. "Led a team of 4 through a platform migration"' },
  ],
  education: { degree: 'BSc Computer Science', school: 'Frederick University', years: '2015 – 2019' },
}

export function yearsOfExperience(start = PROFILE.careerStart, now = new Date()) {
  const s = new Date(start)
  let years = now.getFullYear() - s.getFullYear()
  const anniversaryPassed =
    now.getMonth() > s.getMonth() || (now.getMonth() === s.getMonth() && now.getDate() >= s.getDate())
  if (!anniversaryPassed) years--
  return years
}
