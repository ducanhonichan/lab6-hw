import { useState } from 'react'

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

  const activeStory = stories.find(
    (story) => story._id === activeId,
  )

  return (
    <section aria-label="Evidence stories">
      <h2>Stories</h2>

      <div className="stories-strip">
        {stories.map((story) => (
          <button
            key={story._id}
            type="button"
            className="story-button"
            aria-label={`View story by ${story.username}`}
            aria-pressed={activeId === story._id}
            onClick={() =>
              setActiveId((prev) =>
                prev === story._id ? null : story._id,
              )
            }
          >
            <span className="story-avatar" aria-hidden="true">
              {story.username.slice(0, 2).toUpperCase()}
            </span>

            <span>{story.username}</span>
          </button>
        ))}
      </div>

      {activeStory && (
        <article className="story-detail">
          <h3>{activeStory.title}</h3>
          <p>{activeStory.description}</p>
        </article>
      )}
    </section>
  )
}