import { useId, useState } from 'react'

export interface StoryProps {
  _id: string
  username: string
  title: string
  description: string
}

interface StoriesStripProps {
  stories: StoryProps[]
}

export function StoriesStrip({ stories }: StoriesStripProps) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const detailsId = useId()

  const activeIndex = stories.findIndex(story => story._id === activeId)
  const activeStory = stories[activeIndex]

  function moveStory(direction: number) {
    if (stories.length === 0) return

    const nextIndex = activeIndex === -1
      ? (direction > 0 ? 0 : stories.length - 1)
      : (activeIndex + direction + stories.length) % stories.length

    setActiveId(stories[nextIndex]?._id ?? null)
  }

  return (
    <section
      aria-label="Evidence stories"
      aria-roledescription="carousel"
    >
      <h2>Stories</h2>

      <div className="story-controls">
        <button
          type="button"
          aria-label="Previous story"
          aria-controls={detailsId}
          disabled={stories.length < 2}
          onClick={() => moveStory(-1)}
        >
          Previous
        </button>

        <span>
          {activeIndex >= 0
            ? `${activeIndex + 1} / ${stories.length}`
            : `${stories.length} stories`}
        </span>

        <button
          type="button"
          aria-label="Next story"
          aria-controls={detailsId}
          disabled={stories.length < 2}
          onClick={() => moveStory(1)}
        >
          Next
        </button>
      </div>

      <div className="stories-strip">
        {stories.map(story => (
          <button
            key={story._id}
            type="button"
            className="story-button"
            aria-label={`View story by ${story.username}`}
            aria-pressed={activeId === story._id}
            aria-controls={detailsId}
            onClick={() => setActiveId(prev =>
              prev === story._id ? null : story._id
            )}
          >
            <span className="story-avatar" aria-hidden="true">
              {story.username.slice(0, 2).toUpperCase()}
            </span>
            <span>{story.username}</span>
          </button>
        ))}
      </div>

      <div id={detailsId} aria-live="polite">
        {activeStory && (
          <article className="story-detail">
            <h3>{activeStory.title}</h3>
            <p>{activeStory.description}</p>
          </article>
        )}
      </div>
    </section>
  )
}
