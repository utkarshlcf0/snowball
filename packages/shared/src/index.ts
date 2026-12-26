export type HealthResponse = { status: "ok" };

export type GoogleSignInRequest = { idToken: string };

export type RefreshRequest = { refreshToken: string };

export type LogoutRequest = RefreshRequest;

export type RefreshResponse = {
  accessToken: string;
  refreshToken: string;
};

export type UserProfile = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
};

export type GoogleSignInResponse = RefreshResponse & {
  user: UserProfile;
};

export type Difficulty = "EASY" | "MEDIUM" | "HARD";
type Progress = { solved: number; total: number };
type TopicProgress = Progress & { id: number; name: string };
export type TopicsResponse = { topics: (TopicProgress & { starred: number })[] };
export type TopicProblemsResponse = {
  problems: {
    id: number;
    title: string;
    difficulty: Difficulty;
    attemptCount: number;
    solved: boolean;
    starred: boolean;
  }[];
};
type Activity = { solved: number; revisions: number };

export type DayAttempt = { id: string; problemId: number; title: string };
export type DayActivityResponse = { solved: DayAttempt[]; revisions: DayAttempt[] };

export type DashboardResponse = {
  progress: Progress & { difficulty: Record<Difficulty, Progress> };
  today: Activity;
  streak: { current: number; best: number };
  recentAttempts: {
    id: string;
    problemId: number;
    title: string;
    difficulty: Difficulty;
    attemptNumber: number;
    attemptedAt: string;
  }[];
  topics: TopicProgress[];
  heatmap: (Activity & { date: string })[];
};

export type ProblemSearchResponse = {
  problems: {
    id: number;
    title: string;
    difficulty: Difficulty;
    attemptCount: number;
    topicId: number;
    topicName: string;
  }[];
};

export type Assistance = "NONE" | "HINT" | "SOLUTION";
export type Hiccups = "NONE" | "MINOR" | "MAJOR";

export type ProblemDetailResponse = {
  id: number;
  title: string;
  difficulty: Difficulty;
  practiceUrl: string | null;
  solved: boolean;
  starred: boolean;
  attemptCount: number;
  revisionCount: number;
  attempts: {
    id: string;
    attemptNumber: number;
    attemptedAt: string;
    assistance: Assistance;
    hiccups: Hiccups;
    notes: string | null;
  }[];
};

export type StarResponse = { starred: boolean };
export type LogAttemptRequest = {
  id: string;
  assistance: Assistance;
  hiccups: Hiccups;
  notes?: string;
};
export type LogAttemptResponse = { id: string };
