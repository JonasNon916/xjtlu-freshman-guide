import campusPhoto from '../assets/campus.jpg';

export function postPhoto(feed) {
  return feed.media === 'campus' ? campusPhoto : feed.media;
}
