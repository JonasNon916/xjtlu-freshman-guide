export function facultyMailLink(person, query = '') {
  const normalizedQuery = query.toUpperCase().replace(/\W/g, '');
  const course = person.courses.find(code => normalizedQuery.includes(code.toUpperCase())) ?? person.courses[0] ?? 'CourseCode';
  return `mailto:${person.email}?subject=${encodeURIComponent(`[${course}] Question from StudentID`)}`;
}
