import JobBoard from '@/components/JobBoard';

export default function Home() {
  return (
    <>
      <h1 className="text-3xl font-bold">Open roles</h1>
      <p className="mt-1 max-w-prose text-stone-600">Apply once per job and follow your application through every stage.</p>
      <JobBoard />
    </>
  );
}
