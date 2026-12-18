import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { movieApi } from '@/features/movies/api/movieApi';
import { promotionApi } from '@/features/promotions/api/promotionApi';
import { errorMessage } from '@/services/apiClient';
import MovieCard from '@/components/common/MovieCard';
import auditorium from '@/assets/cinema-auditorium.jpg';
import HomeNews from '../components/HomeNews';
import HomeBanner from '../components/HomeBanner';
import QuickBooking from '../components/QuickBooking';

const FEATURED_LIMIT = 6;
const NEWS_LIMIT = 3;

function toMovieCardModel(movie) {
  return {
    ...movie,
    genre: Array.isArray(movie.genres) ? movie.genres.join(', ') : (movie.genre || ''),
    formats: Array.isArray(movie.formats) && movie.formats.length > 0 ? movie.formats : ['2D'],
  };
}

function rankBadgeClass(index) {
  if (index === 0) return 'bg-amber-400 text-slate-950 border-amber-200/80';
  if (index === 1) return 'bg-slate-200 text-slate-950 border-white/80';
  if (index === 2) return 'bg-amber-700 text-white border-amber-500/70';
  return 'bg-slate-900/90 text-slate-100 border-slate-600/80';
}

export default function HomePage() {
  const [movies, setMovies] = useState([]);
  const [featuredMovies, setFeaturedMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [movieId, setMovieId] = useState('');
  const [promotions, setPromotions] = useState();

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setMovieId('');

    Promise.allSettled([
      movieApi.getNowShowingMovies('', controller.signal),
      movieApi.getFeaturedMovies(FEATURED_LIMIT, controller.signal),
      promotionApi.getPromotions(controller.signal),
    ]).then(([showingResult, featuredResult, promotionResult]) => {
      if (controller.signal.aborted) return;

      const showing = showingResult.status === 'fulfilled'
        ? showingResult.value.map((movie) => ({ ...movie, status: 'NOW_SHOWING' }))
        : [];

      if (showingResult.status === 'fulfilled') {
        setMovies(showing);
      } else {
        setMovies([]);
        setError(errorMessage(showingResult.reason));
      }

      if (featuredResult.status === 'fulfilled' && Array.isArray(featuredResult.value)) {
        setFeaturedMovies(featuredResult.value.map(toMovieCardModel));
      } else {
        setFeaturedMovies(showing.slice(0, FEATURED_LIMIT).map(toMovieCardModel));
      }

      // API khuyến mãi lỗi thì để undefined, HomeNews hiện bài giới thiệu mẫu như trước
      setPromotions(promotionResult.status === 'fulfilled'
        ? promotionResult.value.slice(0, NEWS_LIMIT).map(({ id, title, imageUrl }) => ({ id, title, image: imageUrl }))
        : undefined);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });

    return () => controller.abort();
  }, [reload]);

  return (
    <div className="pb-4">
      <HomeBanner />
      <QuickBooking key={`${movieId}-${reload}`} movies={loading ? [] : movies} movieId={movieId} onMovieChange={setMovieId} demo={false} />
      {error && <div className="mx-auto max-w-304 px-4 xl:px-0"><p role="alert" className="py-3 text-sm text-red-300">{error} <button type="button" onClick={() => setReload((n) => n + 1)} className="min-h-11 underline">Thử lại</button></p></div>}
      <section aria-labelledby="featured-films" className="mx-auto max-w-304 px-4 py-12 sm:py-16 xl:px-0">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-brand">Top doanh thu phòng vé</p><h1 id="featured-films" className="text-2xl font-extrabold uppercase sm:text-3xl">Phim nổi bật</h1></div>
          <Link to="/phim" className="flex min-h-11 items-center gap-2 text-sm text-muted hover:text-white">Tất cả phim <ArrowRight size={16} /></Link>
        </div>

        {loading ? (
          <div className="mt-7 grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
            {Array.from({ length: FEATURED_LIMIT }).map((_, index) => (
              <div key={index} className="overflow-hidden rounded-xl border border-[#222E42] bg-[#131B2A] animate-pulse">
                <div className="aspect-[2/3] w-full bg-slate-800/80" />
                <div className="space-y-3 p-4">
                  <div className="h-4 w-4/5 rounded bg-slate-800" />
                  <div className="h-3 w-3/5 rounded bg-slate-800/80" />
                  <div className="h-10 w-full rounded-lg bg-slate-800" />
                </div>
              </div>
            ))}
          </div>
        ) : featuredMovies.length > 0 ? (
          <div className="mt-7 grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
            {featuredMovies.map((movie, index) => (
              <div key={movie.id} className="relative h-full">
                <span
                  className={`pointer-events-none absolute top-3 right-3 z-20 rounded-md border px-2.5 py-1 text-xs font-extrabold tracking-wider shadow-md backdrop-blur-sm ${rankBadgeClass(index)}`}
                >
                  TOP {index + 1}
                </span>
                <MovieCard movie={movie} />
              </div>
            ))}
          </div>
        ) : (
          <p role="status" className="mt-7 rounded-xl border border-line bg-surface px-5 py-10 text-center text-muted">
            Hiện chưa có phim nổi bật nào đang chiếu.
          </p>
        )}
      </section>
      <section className="border-y border-line bg-surface">
        <div className="mx-auto grid max-w-304 items-center gap-8 px-4 py-12 sm:py-16 lg:grid-cols-2 xl:px-0">
          <div className="relative overflow-hidden rounded-2xl"><img src={auditorium} alt="Không gian phòng chiếu điện ảnh" loading="lazy" className="aspect-[4/3] w-full object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-black/90 to-transparent" /><p className="absolute bottom-6 left-6 right-6 text-2xl font-bold">Mọi cảm xúc. Một màn ảnh.</p></div>
          <div><p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-brand">Trải nghiệm Galaxy</p><h2 className="text-2xl font-extrabold uppercase leading-tight sm:text-4xl">Nâng tầm trải nghiệm điện ảnh</h2><p className="my-6 text-sm leading-7 text-muted">Tạm gác nhịp sống thường ngày, đắm mình trong những câu chuyện đầy cảm xúc. Một không gian dành cho bạn và những người cùng yêu điện ảnh.</p><Link to="/lich-chieu" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-bold">Khám phá lịch chiếu <ArrowRight size={16} /></Link></div>
        </div>
      </section>
      {!loading && <HomeNews promotions={promotions} />}
    </div>
  );
}
