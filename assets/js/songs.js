/* The catalogue: every film with songs, and every song.
   Knows nothing about the page or the player. Edit this file to add a song or
   to say what happens during one. The README lists the other steps. */
(function (ng) {
  'use strict';

  // `wide` and `tall` are the pictures behind a song when it fills the screen,
  // for a screen on its side and an upright one. Each is in assets/img twice, as
  // .avif and, for older browsers, .webp.
  var FILMS = {
    'Nobody Owes Anybody': { key: 'noa', page: 'nobody-owes-anybody.html', poster: 'poster-nobody-owes-anybody-480.webp', wide: 'hero-nobody-owes-anybody', tall: 'art-nobody-owes-anybody-tall' },
    Duet: { key: 'duet', page: 'duet.html', poster: 'poster-duet-480.webp', wide: 'art-duet', tall: 'art-duet-tall' },
    Aileen: { key: 'aileen', page: 'aileen.html', poster: 'poster-aileen-480.webp', wide: 'art-aileen', tall: 'art-aileen' }
  };

  // `id` is the name a song's buttons use to find it, in `data-track`.
  // `note` is what happens on screen during the song. `len` is in seconds.
  var SONGS = [
    // Nobody Owes Anybody
    { id: 'n1', film: 'Nobody Owes Anybody', title: "Rockwood", note: "", src: 'assets/audio/nobody-owes-anybody-01-rockwood.mp3', len: 148 },
    { id: 'n2', film: 'Nobody Owes Anybody', title: "The Walk up Knox Hill", note: "", src: 'assets/audio/nobody-owes-anybody-02-the-walk-up-knox-hill.mp3', len: 190 },
    // Duet
    { id: 'd1', film: 'Duet', title: "Gritty Life", note: "Ethan in a bar, early on: whiskey, wit and nowhere to go.", src: 'assets/audio/duet-01-gritty-life.mp3', len: 199 },
    { id: 'd2', film: 'Duet', title: "Words", note: "Annie at choir rehearsal. Ethan hears her and knows.", src: 'assets/audio/duet-02-words.mp3', len: 197 },
    { id: 'd3', film: 'Duet', title: "We Had a Good Run", note: "Annie records alone, for Ethan to carry to Nashville.", src: 'assets/audio/duet-03-we-had-a-good-run.mp3', len: 204 },
    { id: 'd4', film: 'Duet', title: "Needing Nothing More", note: "Their first duet, at a café, just before the accident.", src: 'assets/audio/duet-04-needing-nothing-more.mp3', len: 203 },
    { id: 'd5', film: 'Duet', title: "Beverly", note: "An old, unreleased love song that surfaces in rehab.", src: 'assets/audio/duet-05-beverly.mp3', len: 230 },
    { id: 'd6', film: 'Duet', title: "A Love So Fine", note: "The second duet: love lasts when both can bend.", src: 'assets/audio/duet-06-a-love-so-fine.mp3', len: 252 },
    { id: 'd7', film: 'Duet', title: "With a Little Hope", note: "Annie, on her own, after Ethan pulls away.", src: 'assets/audio/duet-07-with-a-little-hope.mp3', len: 196 },
    { id: 'd8', film: 'Duet', title: "Reputations", note: "Ethan’s pride, and what his name has cost him.", src: 'assets/audio/duet-08-reputations.mp3', len: 230 },
    { id: 'd9', film: 'Duet', title: "Lookin’ Back is My Disease", note: "Ethan counts what he wasted and who he hurt.", src: 'assets/audio/duet-09-lookin-back-is-my-disease.mp3', len: 210 },
    { id: 'd10', film: 'Duet', title: "Voice of an Angel", note: "The final scene. Ethan tells Annie the truth.", src: 'assets/audio/duet-10-voice-of-an-angel.mp3', len: 212 },
    // Aileen
    { id: 'a1', film: 'Aileen', title: "Head in the Clouds", note: "", src: 'assets/audio/aileen-01-head-in-the-clouds.mp3', len: 238 },
    { id: 'a2', film: 'Aileen', title: "Where Mermaids Sing", note: "", src: 'assets/audio/aileen-02-where-mermaids-sing.mp3', len: 208 },
    { id: 'a3', film: 'Aileen', title: "Marked by Love and Shadow", note: "", src: 'assets/audio/aileen-03-marked-by-love-and-shadow.mp3', len: 243 },
    { id: 'a4', film: 'Aileen', title: "Loveless Fool", note: "", src: 'assets/audio/aileen-04-loveless-fool.mp3', len: 242 }
  ];

  function find(test) {
    for (var i = 0; i < SONGS.length; i++) { if (test(SONGS[i])) { return SONGS[i]; } }
    return null;
  }

  // A song's name in a link, as in music.html?song=words
  function slug(song) {
    return song.title.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-');
  }

  ng.songs = {
    byId: function (id) { return find(function (s) { return s.id === id; }); },
    bySlug: function (name) { return find(function (s) { return slug(s) === String(name).toLowerCase(); }); },
    inFilm: function (song) { return SONGS.filter(function (s) { return s.film === song.film; }); },
    film: function (song) { return FILMS[song.film]; },
    slug: slug
  };
})(window.Narragate = window.Narragate || {});
