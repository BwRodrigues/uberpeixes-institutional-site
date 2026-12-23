import freshwaterCourse from "./academy/agua-doce.json";
import freshwaterVideos from "./academy/agua-doce-videos.json";

interface Video {
  id: string;
  title: string;
  url: string;
  channel: string;
  channelUrl: string;
  thumbnail: string;
  durationSeconds: number;
  views: number | null;
  status: string;
}

interface LessonVideos {
  video: Video;
  alternatives: Video[];
}

const curricula = [
  {
    course: freshwaterCourse,
    videos: freshwaterVideos as Record<string, LessonVideos>,
  },
];

export const academyPath = "/academia/";
export const academyDisclosure =
  "Os vídeos disponibilizados nesta plataforma pertencem aos seus respectivos criadores. A Academia Uberpeixes realiza a curadoria e organização de conteúdos educacionais públicos, utilizando os recursos oficiais de incorporação do YouTube. Valorize os criadores visitando e acompanhando seus canais.";

export const courses = curricula.map(({ course, videos }) => {
  const lessonIds = new Set<string>();
  let order = 0;
  const modules = course.modules.map((module, index) => ({
    id: module.id,
    order: index + 1,
    title: module.title,
    lessons: module.lessons.map((lesson) => {
      const media = videos[lesson.id];
      const sources = media ? [media.video, ...media.alternatives] : [];
      if (
        lessonIds.has(lesson.id) ||
        sources.length < 3 ||
        new Set(sources.map(({ id }) => id)).size !== sources.length ||
        sources.some(
          (video) =>
            video.status !== "verificado" ||
            !/^[\w-]{11}$/.test(video.id) ||
            video.url !== `https://www.youtube.com/watch?v=${video.id}` ||
            video.durationSeconds <= 0,
        )
      ) {
        throw new Error(`Confira a curadoria de ${course.id}/${lesson.id}.`);
      }
      lessonIds.add(lesson.id);
      return {
        ...lesson,
        ...media,
        order: ++order,
        path: `${academyPath}${course.id}/${lesson.id}/`,
        module: { id: module.id, title: module.title, order: index + 1 },
      };
    }),
  }));
  return {
    ...course,
    modules,
    lessons: modules.flatMap(({ lessons }) => lessons),
  };
});

export type Course = (typeof courses)[number];

export function videoDuration(seconds: number): string {
  const parts = [Math.floor(seconds / 60), seconds % 60];
  return `${parts[0]}:${String(parts[1]).padStart(2, "0")}`;
}
