import githubMark from '@/assets/marks/github-invertocat-black.svg';

export function GitHubMark({ size }: { size: number }) {
    return <img className="brandmark" src={githubMark} alt="" width={size} height={size * 96 / 98} />;
}
