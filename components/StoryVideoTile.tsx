import React, { useState } from 'react';
import { Play } from 'lucide-react';

interface StoryVideoTileProps {
  /** The story's video link. A link the pop-up cannot play opens in a new tab. */
  videoUrl: string;
  /** The wide picture of the tile (videoTilePicture). Empty: the tile is drawn with no picture. */
  picture: string;
  /** Whose story it is. A screen reader reads "Watch <name>'s story". */
  name: string;
  onClick: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  /** Where the tile sits in its card: its margins and its corners. */
  className?: string;
}

// A tile and the room a placeholder card holds for it are built from the same parts, so a
// card takes exactly the room its placeholder held. The place in the card (margins, corners)
// is on an outer block, and the 16:9 part fills that block: Safari works out a 16:9 height
// from the width a flex child has before its negative margins widen it, so the 16:9 part
// must not carry the margins itself.
const PLACE = 'flex-shrink-0';
const TILE = 'relative block w-full aspect-video';

/** The video of a story, as the first thing in its card: a wide picture with a play button. */
export default function StoryVideoTile({ videoUrl, picture, name, onClick, className = '' }: StoryVideoTileProps) {
  // A picture that does not load leaves the plain tile and its play button.
  const [isPictureBroken, setIsPictureBroken] = useState(false);

  return (
    <div className={`${PLACE} overflow-hidden ${className}`}>
      <a
        href={videoUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClick}
        aria-label={`Watch ${name}'s story`}
        className={`${TILE} rounded-[inherit] bg-brand-text/10 dark:bg-dark-bgTertiary group focus-visible:outline-none`}
      >
        {picture && !isPictureBroken && (
          <img
            src={picture}
            alt=""
            loading="lazy"
            onError={() => setIsPictureBroken(true)}
            // Out of the flow, so a 4:3 still cannot stretch the 16:9 tile and its black bars are cut off.
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        {/* The focus ring is drawn inside this top layer. A ring around the link would be cut off by the card's rounded edge. */}
        <div className="absolute inset-0 flex items-end justify-end rounded-[inherit] p-3 bg-black/5 transition-colors group-hover:bg-black/20 group-focus-visible:bg-black/30 group-focus-visible:ring-4 group-focus-visible:ring-inset group-focus-visible:ring-white">
          <div className="play-mark w-11 h-11 md:w-12 md:h-12 bg-white rounded-full flex items-center justify-center shadow-xl">
            <Play aria-hidden="true" className="w-5 h-5 text-brand-primary fill-brand-primary ml-0.5" />
          </div>
        </div>
      </a>
    </div>
  );
}

interface StoryVideoTileRoomProps {
  /** The same place in the card as the tile it stands for. */
  className?: string;
}

/** The room of a tile with nothing in it, for a card that only holds its place. */
export function StoryVideoTileRoom({ className = '' }: StoryVideoTileRoomProps) {
  return (
    <div className={`${PLACE} ${className}`}>
      <div className={TILE} />
    </div>
  );
}
